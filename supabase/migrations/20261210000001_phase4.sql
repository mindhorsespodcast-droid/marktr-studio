-- =====================================================================
-- Marktr Studio - Phase 4 database
-- Tasks board, task comments + history, edits remaining per client
-- (reels / videos / photos / posts), ideas bank, reminders and the
-- daily 9 am reminders (Supabase's built-in scheduler, pg_cron - free).
--
-- Who can do what:
--   Owner, Manager - all tasks; approve (Done) or send back for changes;
--                    record what was delivered; turn ideas into tasks.
--   Staff          - their own tasks: move to In progress / In review,
--                    add final link and comments. Can't mark Done.
--   Everyone       - sees the ideas bank and adds ideas; own reminders.
-- =====================================================================

-- ---------- Packages: edits included each month ---------------------------
alter table public.packages
  add column reels_per_month  integer not null default 0 check (reels_per_month >= 0),
  add column videos_per_month integer not null default 0 check (videos_per_month >= 0),
  add column photos_per_month integer not null default 0 check (photos_per_month >= 0),
  add column posts_per_month  integer not null default 0 check (posts_per_month >= 0);

-- ---------- Tasks: more detail -------------------------------------------------
alter table public.tasks
  add column description      text,
  add column task_type        text not null default 'edit' check (task_type in ('edit', 'post', 'design', 'other')),
  add column priority         text not null default 'normal' check (priority in ('normal', 'high', 'urgent')),
  add column final_link       text check (final_link is null or final_link ~* '^https?://\S+$'),
  add column done_on          date,          -- India date it was approved as Done (edits count in this month)
  add column done_by          uuid references public.profiles (id),
  add column delivered_reels  integer not null default 0 check (delivered_reels >= 0),
  add column delivered_videos integer not null default 0 check (delivered_videos >= 0),
  add column delivered_photos integer not null default 0 check (delivered_photos >= 0),
  add column delivered_posts  integer not null default 0 check (delivered_posts >= 0),
  add column updated_at       timestamptz not null default now();
create index on public.tasks (client_id, done_on);
create index on public.tasks (status);

create table public.task_comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body        text not null check (length(trim(body)) > 0),
  created_at  timestamptz not null default now()
);
create index on public.task_comments (task_id);

create table public.task_log (
  id           bigint generated always as identity primary key,
  task_id      uuid not null references public.tasks (id) on delete cascade,
  from_status  public.task_status,
  to_status    public.task_status not null,
  note         text,
  changed_by   uuid references public.profiles (id),
  changed_at   timestamptz not null default now()
);
create index on public.task_log (task_id);

create or replace function private.can_see_task(p_task uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_admin() or (private.is_active_user() and exists (
    select 1 from public.tasks where id = p_task and editor_id = auth.uid()))
$$;
grant execute on function private.can_see_task(uuid) to authenticated;

-- Status changes: log them, keep "done" details tidy, tell the right people.
create or replace function private.task_changes()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_me text;
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'done' then
      new.done_on := coalesce(new.done_on, (now() at time zone 'Asia/Kolkata')::date);
      new.done_by := coalesce(new.done_by, auth.uid());
    else
      -- Reopened: it no longer counts as delivered.
      new.done_on := null; new.done_by := null;
      new.delivered_reels := 0; new.delivered_videos := 0; new.delivered_photos := 0; new.delivered_posts := 0;
    end if;
  end if;
  if tg_op = 'INSERT' and new.status = 'done' then
    new.done_on := coalesce(new.done_on, (now() at time zone 'Asia/Kolkata')::date);
  end if;
  return new;
end $$;
create trigger task_changes before insert or update on public.tasks
  for each row execute function private.task_changes();

create or replace function private.task_after_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_log (task_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, auth.uid());
    if new.editor_id is not null then
      perform private.notify(new.editor_id, 'New task for you: ' || new.title
        || coalesce(' (due ' || to_char(new.deadline, 'FMDD Mon') || ')', '') || '.', '/tasks/' || new.id);
    end if;
    return null;
  end if;
  if new.status is distinct from old.status then
    insert into public.task_log (task_id, from_status, to_status, note, changed_by)
    values (new.id, old.status, new.status,
            nullif(current_setting('marktr.task_note', true), ''), auth.uid());
  end if;
  if new.editor_id is distinct from old.editor_id and new.editor_id is not null then
    perform private.notify(new.editor_id, 'Task assigned to you: ' || new.title
      || coalesce(' (due ' || to_char(new.deadline, 'FMDD Mon') || ')', '') || '.', '/tasks/' || new.id);
  end if;
  return null;
end $$;
create trigger task_after_change after insert or update on public.tasks
  for each row execute function private.task_after_change();

-- Owner + manager (except the person doing it)
create or replace function private.notify_admins(p_message text, p_link text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, message, link)
  select id, p_message, p_link from public.profiles
  where role in ('owner', 'manager') and is_active and id is distinct from auth.uid()
$$;

-- ---------- Task actions ----------------------------------------------------------
-- Move a task. Staff: only their own, only To do / In progress / In review.
create or replace function public.move_task(p_task uuid, p_status public.task_status, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_task public.tasks;
  v_admin boolean := private.is_admin();
  v_me text;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found or not private.can_see_task(p_task) then raise exception 'Task not found.'; end if;
  if p_status = 'done' then raise exception 'Use "Approve as Done" to finish a task.'; end if;
  if not v_admin then
    if v_task.status = 'done' then raise exception 'This task is already approved. Ask the owner or manager to reopen it.'; end if;
  end if;
  if v_task.status = p_status then return; end if;
  perform set_config('marktr.task_note', coalesce(trim(p_note), ''), true);
  update public.tasks set status = p_status where id = p_task;

  select full_name into v_me from public.profiles where id = auth.uid();
  if p_status = 'in_review' then
    perform private.notify_admins(coalesce(v_me, 'Someone') || ' sent "' || v_task.title || '" for review.', '/tasks/' || p_task);
  elsif v_task.editor_id is not null and v_task.editor_id <> auth.uid() then
    perform private.notify(v_task.editor_id, '"' || v_task.title || '" moved to '
      || replace(p_status::text, '_', ' ') || coalesce(' by ' || v_me, '') || '.', '/tasks/' || p_task);
  end if;
end $$;

-- Owner/manager: client wants changes. Counts a revision.
create or replace function public.send_back_task(p_task uuid, p_note text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_task public.tasks;
begin
  if not private.is_admin() then raise exception 'Only the owner or manager can send a task back.'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Please write what needs to change.'; end if;
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'Task not found.'; end if;
  perform set_config('marktr.task_note', 'Changes: ' || trim(p_note), true);
  update public.tasks set status = 'in_progress', revision_count = revision_count + 1 where id = p_task;
  if v_task.status = 'in_progress' then
    -- status didn't change, so log it ourselves
    insert into public.task_log (task_id, from_status, to_status, note, changed_by)
    values (p_task, v_task.status, 'in_progress', 'Changes: ' || trim(p_note), auth.uid());
  end if;
  insert into public.task_comments (task_id, author_id, body) values (p_task, auth.uid(), 'Changes needed: ' || trim(p_note));
  perform private.notify(v_task.editor_id, 'Changes needed on "' || v_task.title || '": ' || left(trim(p_note), 120), '/tasks/' || p_task);
  return v_task.revision_count + 1;
end $$;

-- Owner/manager: approve as Done and record what was delivered (counts against edits).
create or replace function public.complete_task(
  p_task uuid, p_reels integer default 0, p_videos integer default 0, p_photos integer default 0,
  p_posts integer default 0, p_final_link text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_task public.tasks;
begin
  if not private.is_admin() then raise exception 'Only the owner or manager can approve a task as Done.'; end if;
  if least(coalesce(p_reels, 0), coalesce(p_videos, 0), coalesce(p_photos, 0), coalesce(p_posts, 0)) < 0 then
    raise exception 'Delivered numbers can''t be negative.';
  end if;
  if nullif(trim(p_final_link), '') is not null and trim(p_final_link) !~* '^https?://\S+$' then
    raise exception 'The final link should start with https://';
  end if;
  select * into v_task from public.tasks where id = p_task for update;
  if not found then raise exception 'Task not found.'; end if;
  if v_task.status = 'done' then raise exception 'This task is already Done.'; end if;
  perform set_config('marktr.task_note', '', true);
  update public.tasks set
    status = 'done', done_on = (now() at time zone 'Asia/Kolkata')::date, done_by = auth.uid(),
    delivered_reels = coalesce(p_reels, 0), delivered_videos = coalesce(p_videos, 0),
    delivered_photos = coalesce(p_photos, 0), delivered_posts = coalesce(p_posts, 0),
    final_link = coalesce(nullif(trim(p_final_link), ''), final_link)
  where id = p_task;
  perform private.notify(v_task.editor_id, '"' || v_task.title || '" was approved. Well done!', '/tasks/' || p_task);
end $$;

-- Assigned person (or admin): save the final link.
create or replace function public.set_task_link(p_task uuid, p_final_link text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.can_see_task(p_task) then raise exception 'Task not found.'; end if;
  if nullif(trim(p_final_link), '') is not null and trim(p_final_link) !~* '^https?://\S+$' then
    raise exception 'The link should start with https://';
  end if;
  update public.tasks set final_link = nullif(trim(p_final_link), '') where id = p_task;
end $$;

-- Comment: tell the other side.
create or replace function public.add_task_comment(p_task uuid, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_task public.tasks;
  v_me text;
begin
  if not private.can_see_task(p_task) then raise exception 'Task not found.'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'Please write a comment.'; end if;
  select * into v_task from public.tasks where id = p_task;
  insert into public.task_comments (task_id, author_id, body) values (p_task, auth.uid(), trim(p_body));
  select full_name into v_me from public.profiles where id = auth.uid();
  if auth.uid() = v_task.editor_id then
    perform private.notify_admins(v_me || ' commented on "' || v_task.title || '": ' || left(trim(p_body), 100), '/tasks/' || p_task);
  else
    perform private.notify(v_task.editor_id, coalesce(v_me, 'Someone') || ' commented on "' || v_task.title || '": '
      || left(trim(p_body), 100), '/tasks/' || p_task);
  end if;
end $$;

-- ---------- Edits remaining per client (like shoots remaining) ----------------
-- included   = package's monthly count for that type
-- carried_in = unused from earlier months (only if the client's missed setting is "carry forward")
-- delivered  = sum from tasks approved as Done in that month
create or replace function public.client_edit_summary(p_month date)
returns table (client_id uuid, kind text, included integer, carried_in integer, delivered integer, remaining integer)
language plpgsql stable security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_month date := date_trunc('month', p_month)::date;
  c       record;
  k       text;
  m       date;
  v_pkg   integer;
  v_done  integer;
  v_carry integer;
  v_avail integer;
begin
  for c in
    select cl.id, cl.missed_shoots,
           (select min(cp.start_date) from public.client_packages cp where cp.client_id = cl.id) as first_start
    from public.clients cl
    where cl.is_active
  loop
    continue when c.first_start is null;
    foreach k in array array['reels', 'videos', 'photos', 'posts'] loop
      v_carry := 0;
      m := date_trunc('month', c.first_start)::date;
      while m <= v_month loop
        select case k when 'reels' then p.reels_per_month when 'videos' then p.videos_per_month
                      when 'photos' then p.photos_per_month else p.posts_per_month end
          into v_pkg
        from public.client_packages cp join public.packages p on p.id = cp.package_id
        where cp.client_id = c.id and cp.start_date <= (m + interval '1 month - 1 day')::date
          and (cp.end_date is null or cp.end_date >= m)
        order by cp.start_date desc limit 1;
        v_pkg := coalesce(v_pkg, 0);

        select coalesce(sum(case k when 'reels' then t.delivered_reels when 'videos' then t.delivered_videos
                                   when 'photos' then t.delivered_photos else t.delivered_posts end), 0)::int
          into v_done
        from public.tasks t
        where t.client_id = c.id and t.status = 'done'
          and t.done_on >= m and t.done_on < (m + interval '1 month')::date;

        if v_pkg = 0 then v_carry := 0; end if;
        v_avail := v_pkg + v_carry;
        if m = v_month and (v_avail > 0 or v_done > 0) then
          client_id := c.id; kind := k; included := v_pkg; carried_in := v_carry;
          delivered := v_done; remaining := greatest(v_avail - v_done, 0);
          return next;
        end if;
        v_carry := case when c.missed_shoots = 'carry_forward' then greatest(v_avail - v_done, 0) else 0 end;
        m := (m + interval '1 month')::date;
      end loop;
    end loop;
  end loop;
end $$;

-- ---------- Staff "my shoots": add client id (for tagging ideas) --------------
create or replace view public.my_shoots
with (security_barrier = true)
as
select
  s.id, s.shoot_date, s.start_time, s.end_time, s.location, s.title, s.brief,
  s.onsite_contact, s.status, c.business_name as client_name,
  (select string_agg(p.full_name, ', ' order by p.full_name)
     from public.shoot_staff x join public.profiles p on p.id = x.staff_id
     where x.shoot_id = s.id) as team,
  (select string_agg(e.name, ', ' order by e.name)
     from public.shoot_equipment x join public.equipment e on e.id = x.equipment_id
     where x.shoot_id = s.id) as equipment,
  s.client_id
from public.shoots s
join public.clients c on c.id = s.client_id
where private.is_on_shoot(s.id);

-- Staff read their tasks with the client name (they can't read the clients table).
create view public.my_tasks
with (security_barrier = true)
as
select t.id, t.title, t.description, t.task_type, t.priority, t.status, t.deadline, t.links,
       t.final_link, t.revision_count, t.shoot_id, t.done_on, t.created_at, t.updated_at,
       c.business_name as client_name
from public.tasks t
left join public.clients c on c.id = t.client_id
where t.editor_id = auth.uid() and private.is_active_user();
revoke all on public.my_tasks from anon, public;
grant select on public.my_tasks to authenticated;

-- ---------- Ideas bank ---------------------------------------------------------
create table public.ideas (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (length(trim(title)) > 0),
  details         text,
  client_id       uuid references public.clients (id) on delete set null,
  format          text not null default 'reel' check (format in ('reel', 'post', 'story', 'ad', 'campaign', 'other')),
  reference_link  text check (reference_link is null or reference_link ~* '^https?://\S+$'),
  status          text not null default 'new' check (status in ('new', 'approved', 'planned', 'used', 'dropped')),
  added_by        uuid references public.profiles (id) on delete set null default auth.uid(),
  shoot_id        uuid references public.shoots (id) on delete set null,
  task_id         uuid references public.tasks (id) on delete set null,
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now()
);
create index on public.ideas (status);
create index on public.ideas (client_id);

-- Everyone sees ideas with client and author names (no other client details).
create view public.ideas_view
with (security_barrier = true)
as
select i.id, i.title, i.details, i.client_id, c.business_name as client_name, i.format, i.reference_link,
       i.status, i.added_by, p.full_name as added_by_name, i.shoot_id, i.task_id, i.created_at, i.is_sample
from public.ideas i
left join public.clients c on c.id = i.client_id
left join public.profiles p on p.id = i.added_by
where private.is_active_user();
revoke all on public.ideas_view from anon, public;
grant select on public.ideas_view to authenticated;

-- Content ideas typed in "Mark as Shot" go into the bank.
create or replace function private.idea_from_report()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_client uuid;
  v_sample boolean;
begin
  if coalesce(trim(new.content_ideas), '') <> '' then
    select client_id, is_sample into v_client, v_sample from public.shoots where id = new.shoot_id;
    insert into public.ideas (title, details, client_id, format, status, added_by, shoot_id, is_sample)
    values (left(trim(new.content_ideas), 80), trim(new.content_ideas), v_client, 'reel', 'new',
            new.marked_by, new.shoot_id, coalesce(v_sample, false));
  end if;
  return null;
end $$;
create trigger idea_from_report after insert on public.shoot_reports
  for each row execute function private.idea_from_report();

-- Staff may tag only clients they shoot for.
create or replace function private.guard_idea()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or private.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.added_by := auth.uid();
    new.status := 'new';
    new.task_id := null;
  elsif new.status is distinct from old.status or new.task_id is distinct from old.task_id then
    raise exception 'Only the owner or manager can change an idea''s status.';
  end if;
  if new.client_id is not null and (tg_op = 'INSERT' or new.client_id is distinct from old.client_id)
     and not exists (select 1 from public.shoots s where s.client_id = new.client_id and private.is_on_shoot(s.id)) then
    raise exception 'You can only tag clients you shoot for.';
  end if;
  return new;
end $$;
create trigger guard_idea before insert or update on public.ideas
  for each row execute function private.guard_idea();

-- ---------- Reminders ----------------------------------------------------------
create table public.reminders (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  for_user    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  message     text not null check (length(trim(message)) > 0),
  remind_at   timestamptz not null,
  repeat      text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly')),
  link        text,
  sent_at     timestamptz,
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on public.reminders (remind_at) where sent_at is null;

create or replace function private.guard_reminder()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  if new.for_user <> auth.uid() and not private.is_admin() then
    raise exception 'You can set reminders for yourself only.';
  end if;
  if tg_op = 'UPDATE' and (new.remind_at is distinct from old.remind_at) then new.sent_at := null; end if;
  return new;
end $$;
create trigger guard_reminder before insert or update on public.reminders
  for each row execute function private.guard_reminder();

-- Runs every 5 minutes: turns due reminders into notifications.
create or replace function private.send_due_reminders()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in select * from public.reminders where sent_at is null and remind_at <= now() for update skip locked loop
    insert into public.notifications (user_id, message, link)
    values (r.for_user, '⏰ ' || r.message
              || case when r.created_by <> r.for_user
                      then ' (from ' || coalesce((select full_name from public.profiles where id = r.created_by), 'team') || ')'
                      else '' end,
            coalesce(r.link, '/reminders'));
    if r.repeat = 'none' then
      update public.reminders set sent_at = now() where id = r.id;
    else
      -- next time in the future (skips missed ones if the scheduler was off)
      update public.reminders set remind_at = (
        select min(t) from generate_series(r.remind_at,
          now() + case r.repeat when 'daily' then interval '1 day' when 'weekly' then interval '7 days' else interval '1 month' end,
          case r.repeat when 'daily' then interval '1 day' when 'weekly' then interval '7 days' else interval '1 month' end) t
        where t > now())
      where id = r.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- Daily 9 am reminders -------------------------------------------------
create table private.digest_runs (day date primary key, ran_at timestamptz not null default now());

create or replace function private.daily_digest(p_force boolean default false)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_tomorrow date := v_today + 1;
  v_month_end date := (date_trunc('month', v_today) + interval '1 month - 1 day')::date;
  v_n integer := 0;
  r record;
  v_count integer;
  v_text text;
begin
  if not p_force then
    insert into private.digest_runs (day) values (v_today) on conflict do nothing;
    if not found then return 0; end if;   -- already ran today
  end if;

  -- Each person: tomorrow's shoots
  for r in
    select ss.staff_id, count(*) as n,
           string_agg(c.business_name || ' ' || to_char(s.start_time, 'FMHH12:MI am'), ', ' order by s.start_time) as list
    from public.shoots s join public.shoot_staff ss on ss.shoot_id = s.id join public.clients c on c.id = s.client_id
    join public.profiles p on p.id = ss.staff_id and p.is_active
    where s.shoot_date = v_tomorrow and s.status = 'pending'
    group by ss.staff_id
  loop
    insert into public.notifications (user_id, message, link)
    values (r.staff_id, 'Tomorrow: ' || r.n || case when r.n = 1 then ' shoot - ' else ' shoots - ' end || r.list || '.', '/my-shoots');
    v_n := v_n + 1;
  end loop;

  -- Each person: their tasks due today or overdue
  for r in
    select t.editor_id,
           count(*) filter (where t.deadline = v_today) as due_today,
           count(*) filter (where t.deadline < v_today) as overdue
    from public.tasks t join public.profiles p on p.id = t.editor_id and p.is_active
    where t.status <> 'done' and t.deadline <= v_today
    group by t.editor_id
  loop
    insert into public.notifications (user_id, message, link)
    values (r.editor_id, 'Your tasks: '
      || concat_ws(' and ',
           case when r.due_today > 0 then r.due_today || ' due today' end,
           case when r.overdue > 0 then r.overdue || ' overdue' end) || '.', '/my-tasks');
    v_n := v_n + 1;
  end loop;

  -- Owner + manager: one summary
  v_text := concat_ws(' · ',
    (select case when count(*) > 0 then count(*) || ' overdue shoot' || case when count(*) > 1 then 's' else '' end end
       from public.shoots where status = 'pending' and shoot_date < v_today),
    (select case when count(*) > 0 then count(*) || ' task' || case when count(*) > 1 then 's' else '' end || ' past deadline' end
       from public.tasks where status <> 'done' and deadline < v_today),
    (select case when count(*) > 0 then count(*) || ' task' || case when count(*) > 1 then 's' else '' end || ' waiting for review' end
       from public.tasks where status = 'in_review'),
    (select case when count(*) > 0 then count(*) || ' bill' || case when count(*) > 1 then 's' else '' end || ' overdue' end
       from public.invoice_summary where payment_state = 'overdue'),
    (select case when count(*) > 0 then count(*) || ' bill' || case when count(*) > 1 then 's' else '' end || ' due today' end
       from public.invoice_summary where payment_state in ('unpaid', 'part_paid') and due_date = v_today),
    (select case when count(*) > 0 then 'On leave tomorrow: ' || string_agg(p.full_name, ', ') end
       from public.leaves l join public.profiles p on p.id = l.staff_id
       where l.status = 'approved' and v_tomorrow between l.from_date and l.to_date));
  if v_month_end - v_today <= 7 then
    select count(*) into v_count
    from public.client_month_summary(v_today) x where x.remaining > x.booked_pending;
    if v_count > 0 then
      v_text := concat_ws(' · ', v_text, 'Month ends in ' || (v_month_end - v_today) || ' days: '
        || v_count || ' client' || case when v_count > 1 then 's have' else ' has' end || ' shoots not booked');
    end if;
    select count(distinct client_id) into v_count from public.client_edit_summary(v_today) where remaining > 0;
    if v_count > 0 then
      v_text := concat_ws(' · ', v_text, v_count || ' client' || case when v_count > 1 then 's have' else ' has' end || ' edits left this month');
    end if;
  end if;
  if coalesce(v_text, '') <> '' then
    insert into public.notifications (user_id, message, link)
    select id, 'Good morning! ' || v_text || '.', '/dashboard'
    from public.profiles where role in ('owner', 'manager') and is_active;
    v_n := v_n + 1;
  end if;

  -- Owner: month end = salaries
  if v_today = v_month_end then
    select count(*) into v_count from (
      select 1 from public.shoot_pay where status = 'waiting'
      union all select 1 from public.overtime where status = 'waiting'
      union all select 1 from public.shoot_expenses where approved is null
      union all select 1 from public.leaves where status = 'requested') w;
    insert into public.notifications (user_id, message, link)
    select id, 'Last day of the month: time to finalise salaries.'
           || case when v_count > 0 then ' ' || v_count || ' item' || case when v_count > 1 then 's' else '' end || ' still waiting in Approvals.' else '' end,
           '/salaries'
    from public.profiles where role = 'owner' and is_active;
    v_n := v_n + 1;
  end if;
  return v_n;
end $$;

-- The scheduler (free, built into Supabase). Times are UTC: 03:30 UTC = 9:00 am India.
create extension if not exists pg_cron;
do $$
begin
  perform cron.unschedule(jobname) from cron.job where jobname in ('marktr-daily-9am', 'marktr-reminders');
  perform cron.schedule('marktr-daily-9am', '30 3 * * *', 'select private.daily_digest()');
  perform cron.schedule('marktr-reminders', '*/5 * * * *', 'select private.send_due_reminders()');
end $$;

-- ---------- Permissions -----------------------------------------------------------
revoke all on function public.move_task, public.send_back_task, public.complete_task, public.set_task_link,
  public.add_task_comment, public.client_edit_summary from public, anon;
grant execute on function public.move_task, public.send_back_task, public.complete_task, public.set_task_link,
  public.add_task_comment, public.client_edit_summary to authenticated;
revoke all on function private.send_due_reminders(), private.daily_digest(boolean) from public, anon, authenticated;
revoke all on public.my_shoots from anon, public;
grant select on public.my_shoots to authenticated;

alter table public.task_comments enable row level security;
alter table public.task_log      enable row level security;
alter table public.ideas         enable row level security;
alter table public.reminders     enable row level security;
revoke all on public.task_comments, public.task_log, public.ideas, public.reminders from anon;

-- Comments + history: whoever can see the task. New comments go through add_task_comment().
create policy "read task comments" on public.task_comments
  for select to authenticated using (private.can_see_task(task_id));
create policy "delete own comment" on public.task_comments
  for delete to authenticated using (author_id = auth.uid() or private.is_owner());
create policy "read task history" on public.task_log
  for select to authenticated using (private.can_see_task(task_id));

-- Ideas: everyone reads and adds; owner/manager change anything; staff edit/delete their own new ideas.
create policy "read ideas" on public.ideas
  for select to authenticated using (private.is_active_user());
create policy "add ideas" on public.ideas
  for insert to authenticated with check (private.is_active_user());
create policy "admins: change ideas" on public.ideas
  for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "edit own new ideas" on public.ideas
  for update to authenticated using (added_by = auth.uid() and status = 'new' and private.is_active_user())
  with check (added_by = auth.uid());
create policy "admins: delete ideas" on public.ideas
  for delete to authenticated using (private.is_admin());
create policy "delete own new ideas" on public.ideas
  for delete to authenticated using (added_by = auth.uid() and status = 'new' and private.is_active_user());

-- Reminders: your own (ones you made or ones for you).
create policy "read own reminders" on public.reminders
  for select to authenticated using (private.is_active_user() and (created_by = auth.uid() or for_user = auth.uid()));
create policy "add reminders" on public.reminders
  for insert to authenticated with check (private.is_active_user());
create policy "change own reminders" on public.reminders
  for update to authenticated using (created_by = auth.uid() and private.is_active_user())
  with check (created_by = auth.uid());
create policy "delete own reminders" on public.reminders
  for delete to authenticated using (private.is_active_user() and (created_by = auth.uid() or for_user = auth.uid()));
