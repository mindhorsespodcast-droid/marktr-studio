-- =====================================================================
-- Marktr Studio - Phase 1 database
-- Login roles, clients, packages, equipment, shoots, shoot status,
-- "Mark as Shot", editing tasks, notifications.
--
-- Privacy is enforced HERE (row level security), not only in the screens:
--   Owner   - everything
--   Manager - clients, packages, calendar, tasks, payment status. No salaries.
--   Staff   - only their own shoots, tasks and (later) salary slips.
--
-- All dates and times are India time (Asia/Kolkata). Money is INR.
-- =====================================================================

-- ---------- Types --------------------------------------------------------
create type public.app_role as enum ('owner', 'manager', 'staff');
create type public.shoot_status as enum
  ('pending', 'shot', 'editing', 'client_review', 'delivered', 'cancelled');
create type public.shoot_payment_status as enum
  ('unpaid', 'advance_paid', 'paid', 'included_in_package');
create type public.task_status as enum ('todo', 'in_progress', 'in_review', 'done');

-- Helper functions live in a schema the website API cannot call directly.
create schema if not exists private;

-- ---------- People -------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null default '',
  phone       text,
  role        public.app_role not null default 'staff',
  is_active   boolean not null default true,
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Who is asking? (Returns nothing for deactivated people, so they lose access.)
create or replace function private.my_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function private.is_owner()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() = 'owner', false) $$;

create or replace function private.is_admin()  -- owner or manager
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() in ('owner', 'manager'), false) $$;

create or replace function private.is_active_user()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.my_role() is not null $$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- New login -> new profile. The very first person becomes the Owner,
-- everyone after that starts as Staff (the Owner can change it).
-- Safety: a login NOT created by the Owner from the Team page (for example if
-- public sign-up was switched on by mistake) starts switched OFF, so a stranger
-- sees nothing. app_metadata can only be set by the server, never by the person.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_first boolean := not exists (select 1 from public.profiles);
begin
  insert into public.profiles (id, full_name, email, role, is_sample, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    case
      when v_first then 'owner'::public.app_role
      when new.raw_user_meta_data ->> 'role' in ('manager', 'staff')
        then (new.raw_user_meta_data ->> 'role')::public.app_role
      else 'staff'::public.app_role
    end,
    coalesce((new.raw_user_meta_data ->> 'is_sample')::boolean, false),
    v_first or coalesce((new.raw_app_meta_data ->> 'invited')::boolean, false)
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Only the Owner may change roles or switch people on/off.
create or replace function private.guard_profile_changes()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;  -- setup scripts / server admin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not private.is_owner() then
    raise exception 'Only the owner can change roles or deactivate people.';
  end if;
  if new.id = auth.uid() and new.role is distinct from old.role then
    raise exception 'You cannot change your own role.';
  end if;
  return new;
end $$;

create trigger guard_profile_changes
  before update on public.profiles
  for each row execute function private.guard_profile_changes();

-- ---------- Packages and services ----------------------------------------
create table public.packages (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  price              numeric(12, 2) not null default 0 check (price >= 0),  -- INR per month
  shoots_per_month   integer not null default 0 check (shoots_per_month >= 0),
  deliverables       text,
  revisions          integer not null default 0 check (revisions >= 0),
  is_active          boolean not null default true,
  is_sample          boolean not null default false,
  created_at         timestamptz not null default now()
);

-- ---------- Clients ------------------------------------------------------
create table public.clients (
  id                  uuid primary key default gen_random_uuid(),
  business_name       text not null,
  contact_person      text,
  phone               text,
  whatsapp            text,
  email               text,
  address             text,
  city                text,
  state               text,             -- used later to pick CGST+SGST vs IGST
  gst_number          text check (gst_number is null or gst_number ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  notes               text,
  missed_shoots       text not null default 'carry_forward'
                        check (missed_shoots in ('carry_forward', 'expire')),
  is_active           boolean not null default true,
  is_sample           boolean not null default false,
  created_at          timestamptz not null default now()
);

-- Which package a client is on, and when. Gives us package history.
create table public.client_packages (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients (id) on delete cascade,
  package_id    uuid not null references public.packages (id),
  start_date    date not null default (now() at time zone 'Asia/Kolkata')::date,
  end_date      date,
  monthly_price numeric(12, 2) check (monthly_price >= 0),  -- if different from the package price
  notes         text,
  is_sample     boolean not null default false,
  created_at    timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index on public.client_packages (client_id);

-- ---------- Equipment ----------------------------------------------------
create table public.equipment (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text,
  serial_no   text,
  notes       text,
  is_active   boolean not null default true,
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- Shoots -------------------------------------------------------
-- Date and times are India time, stored as plain date + time (no time-zone maths).
create table public.shoots (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null references public.clients (id),
  shoot_date       date not null,
  start_time       time not null,
  end_time         time not null,
  location         text,
  title            text,             -- e.g. "Diwali reel + product photos"
  brief            text,             -- what to shoot, shown to staff
  onsite_contact   text,             -- name + phone staff can call on the day
  status           public.shoot_status not null default 'pending',
  payment_status   public.shoot_payment_status not null default 'included_in_package',
  created_by       uuid references public.profiles (id) default auth.uid(),
  is_sample        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (end_time > start_time)
);
create index on public.shoots (shoot_date);
create index on public.shoots (client_id);

create table public.shoot_staff (
  shoot_id  uuid not null references public.shoots (id) on delete cascade,
  staff_id  uuid not null references public.profiles (id),
  primary key (shoot_id, staff_id)
);
create index on public.shoot_staff (staff_id);

create table public.shoot_equipment (
  shoot_id      uuid not null references public.shoots (id) on delete cascade,
  equipment_id  uuid not null references public.equipment (id),
  primary key (shoot_id, equipment_id)
);
create index on public.shoot_equipment (equipment_id);

create or replace function private.is_on_shoot(p_shoot uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_active_user() and exists (
    select 1 from public.shoot_staff where shoot_id = p_shoot and staff_id = auth.uid())
$$;
grant execute on function private.is_on_shoot(uuid) to authenticated;

-- "Mark as Shot" details
create table public.shoot_reports (
  id              uuid primary key default gen_random_uuid(),
  shoot_id        uuid not null references public.shoots (id) on delete cascade,
  footage_link    text not null check (footage_link ~* '^https?://\S+$'),
  actual_start    time not null,
  actual_end      time not null,
  what_was_shot   text not null,
  issues          text,
  cash_collected  numeric(12, 2) not null default 0 check (cash_collected >= 0),
  content_ideas   text,
  marked_by       uuid not null references public.profiles (id),
  marked_at       timestamptz not null default now(),
  superseded_at   timestamptz,   -- set when the Owner moves the shoot back to Pending
  is_sample       boolean not null default false
);
-- Only one current report per shoot; older ones are kept as history.
create unique index shoot_reports_one_current on public.shoot_reports (shoot_id)
  where superseded_at is null;

create table public.shoot_expenses (
  id              uuid primary key default gen_random_uuid(),
  shoot_id        uuid not null references public.shoots (id) on delete cascade,
  description     text not null,
  amount          numeric(12, 2) not null check (amount > 0),
  bill_photo_path text,          -- private file in the "bills" storage bucket
  approved        boolean,       -- null = waiting, true/false = owner decided (Phase 3)
  added_by        uuid not null references public.profiles (id),
  created_at      timestamptz not null default now(),
  is_sample       boolean not null default false
);
create index on public.shoot_expenses (shoot_id);

create table public.shoot_status_log (
  id           bigint generated always as identity primary key,
  shoot_id     uuid not null references public.shoots (id) on delete cascade,
  from_status  public.shoot_status,
  to_status    public.shoot_status not null,
  changed_by   uuid references public.profiles (id),
  changed_at   timestamptz not null default now()
);
create index on public.shoot_status_log (shoot_id);

-- ---------- Tasks (fuller screens come in Phase 4) ------------------------
create table public.tasks (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  client_id       uuid references public.clients (id),
  shoot_id        uuid references public.shoots (id) on delete set null,
  editor_id       uuid references public.profiles (id),
  deadline        date,
  links           text,
  revision_count  integer not null default 0 check (revision_count >= 0),
  status          public.task_status not null default 'todo',
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now(),
  is_sample       boolean not null default false
);
create index on public.tasks (editor_id);

-- ---------- Notifications ------------------------------------------------
create table public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  message     text not null,
  link        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on public.notifications (user_id, is_read);

-- ---------- Shoot status rules -------------------------------------------
-- 1. Only the Owner can move a shoot back to Pending.
-- 2. A shoot only becomes "Shot" through the Mark as Shot form (needs footage link).
-- 3. Every status change is logged with who and when.
create or replace function private.guard_shoot_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    if auth.uid() is not null then
      if new.status = 'pending' and not private.is_owner() then
        raise exception 'Only the owner can move a shoot back to Pending.';
      end if;
      if new.status <> 'cancelled' and new.status <> 'pending'
         and not exists (select 1 from public.shoot_reports
                         where shoot_id = new.id and superseded_at is null) then
        raise exception 'Use "Mark as Shot" first (it needs the footage link).';
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger guard_shoot_status
  before update on public.shoots
  for each row execute function private.guard_shoot_status();

create or replace function private.log_shoot_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.shoot_status_log (shoot_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.shoot_status_log (shoot_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return null;
end $$;

create trigger log_shoot_status
  after insert or update of status on public.shoots
  for each row execute function private.log_shoot_status();

-- Owner moving a shoot back to Pending: the old report is kept as history,
-- and the shoot can be marked as Shot again.
create or replace function private.clear_report_on_reopen()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' and old.status <> 'pending' then
    update public.shoot_reports set superseded_at = now()
    where shoot_id = new.id and superseded_at is null;
  end if;
  return null;
end $$;

create trigger clear_report_on_reopen
  after update of status on public.shoots
  for each row execute function private.clear_report_on_reopen();

-- ---------- Mark as Shot (the only way to set "Shot") ---------------------
create or replace function public.mark_as_shot(
  p_shoot_id       uuid,
  p_footage_link   text,
  p_actual_start   time,
  p_actual_end     time,
  p_what_was_shot  text,
  p_issues         text default null,
  p_cash_collected numeric default 0,
  p_content_ideas  text default null,
  p_expenses       jsonb default '[]'::jsonb   -- [{description, amount, bill_photo_path}]
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_shoot    public.shoots;
  v_client   text;
  v_me       text;
  v_exp      jsonb;
begin
  if not (private.is_on_shoot(p_shoot_id) or private.is_admin()) then
    raise exception 'You are not assigned to this shoot.';
  end if;

  select * into v_shoot from public.shoots where id = p_shoot_id for update;
  if not found then raise exception 'Shoot not found.'; end if;
  if v_shoot.status <> 'pending' then
    raise exception 'This shoot is already marked as %.', replace(v_shoot.status::text, '_', ' ');
  end if;
  if coalesce(trim(p_footage_link), '') !~* '^https?://\S+$' then
    raise exception 'Please paste the footage link (it should start with https://).';
  end if;
  if coalesce(trim(p_what_was_shot), '') = '' then
    raise exception 'Please write what was shot.';
  end if;
  if p_actual_end <= p_actual_start then
    raise exception 'End time must be after start time.';
  end if;

  insert into public.shoot_reports
    (shoot_id, footage_link, actual_start, actual_end, what_was_shot, issues,
     cash_collected, content_ideas, marked_by)
  values
    (p_shoot_id, trim(p_footage_link), p_actual_start, p_actual_end, trim(p_what_was_shot),
     nullif(trim(p_issues), ''), coalesce(p_cash_collected, 0), nullif(trim(p_content_ideas), ''),
     auth.uid());

  for v_exp in select * from jsonb_array_elements(coalesce(p_expenses, '[]'::jsonb)) loop
    if coalesce(trim(v_exp ->> 'description'), '') <> '' and (v_exp ->> 'amount')::numeric > 0 then
      -- Bill photos must be in the uploader's own folder.
      if v_exp ->> 'bill_photo_path' is not null
         and split_part(v_exp ->> 'bill_photo_path', '/', 1) <> auth.uid()::text then
        raise exception 'Bill photo upload is not valid. Please upload it again.';
      end if;
      insert into public.shoot_expenses (shoot_id, description, amount, bill_photo_path, added_by)
      values (p_shoot_id, trim(v_exp ->> 'description'), (v_exp ->> 'amount')::numeric,
              nullif(v_exp ->> 'bill_photo_path', ''), auth.uid());
    end if;
  end loop;

  update public.shoots set status = 'shot' where id = p_shoot_id;

  select business_name into v_client from public.clients where id = v_shoot.client_id;
  select full_name into v_me from public.profiles where id = auth.uid();

  -- Editing task, deadline 3 days after the shoot. Owner/Manager picks the editor.
  insert into public.tasks (title, client_id, shoot_id, deadline, links, created_by, is_sample)
  values ('Edit: ' || v_client || ' - ' || to_char(v_shoot.shoot_date, 'DD Mon'),
          v_shoot.client_id, p_shoot_id, v_shoot.shoot_date + 3, trim(p_footage_link),
          auth.uid(), v_shoot.is_sample);

  -- Tell every owner.
  insert into public.notifications (user_id, message, link)
  select id, coalesce(v_me, 'Someone') || ' marked ' || v_client || ' ('
             || to_char(v_shoot.shoot_date, 'DD Mon') || ') as Shot. Editing task created.',
         '/shoots/' || p_shoot_id
  from public.profiles where role = 'owner' and is_active;
end $$;

revoke all on function public.mark_as_shot from public, anon;
grant execute on function public.mark_as_shot to authenticated;

-- ---------- Double-booking check -----------------------------------------
-- Returns clashes (does not block - the screen shows a warning).
create or replace function public.booking_conflicts(
  p_date          date,
  p_start         time,
  p_end           time,
  p_staff_ids     uuid[],
  p_equipment_ids uuid[],
  p_ignore_shoot  uuid default null
)
returns table (kind text, name text, shoot_id uuid, client text, start_time time, end_time time)
language sql stable security definer set search_path = ''
as $$
  select 'staff', p.full_name, s.id, c.business_name, s.start_time, s.end_time
  from public.shoots s
  join public.shoot_staff ss on ss.shoot_id = s.id
  join public.profiles p on p.id = ss.staff_id
  join public.clients c on c.id = s.client_id
  where private.is_admin()
    and s.shoot_date = p_date and s.status <> 'cancelled'
    and s.id is distinct from p_ignore_shoot
    and ss.staff_id = any (coalesce(p_staff_ids, '{}'))
    and s.start_time < p_end and p_start < s.end_time
  union all
  select 'equipment', e.name, s.id, c.business_name, s.start_time, s.end_time
  from public.shoots s
  join public.shoot_equipment se on se.shoot_id = s.id
  join public.equipment e on e.id = se.equipment_id
  join public.clients c on c.id = s.client_id
  where private.is_admin()
    and s.shoot_date = p_date and s.status <> 'cancelled'
    and s.id is distinct from p_ignore_shoot
    and se.equipment_id = any (coalesce(p_equipment_ids, '{}'))
    and s.start_time < p_end and p_start < s.end_time
$$;
revoke all on function public.booking_conflicts from public, anon;
grant execute on function public.booking_conflicts to authenticated;

-- ---------- What staff see for their own shoots ---------------------------
-- Staff can't read the clients table (GST, notes, package, payments).
-- This view gives them only what they need on the day.
create view public.my_shoots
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
     where x.shoot_id = s.id) as equipment
from public.shoots s
join public.clients c on c.id = s.client_id
where private.is_on_shoot(s.id);

revoke all on public.my_shoots from anon, public;
grant select on public.my_shoots to authenticated;

-- ---------- Row level security -------------------------------------------
alter table public.profiles          enable row level security;
alter table public.packages          enable row level security;
alter table public.clients           enable row level security;
alter table public.client_packages   enable row level security;
alter table public.equipment         enable row level security;
alter table public.shoots            enable row level security;
alter table public.shoot_staff       enable row level security;
alter table public.shoot_equipment   enable row level security;
alter table public.shoot_reports     enable row level security;
alter table public.shoot_expenses    enable row level security;
alter table public.shoot_status_log  enable row level security;
alter table public.tasks             enable row level security;
alter table public.notifications     enable row level security;

-- Logged-out visitors get nothing at all.
revoke all on all tables in schema public from anon;

-- profiles: every active team member can see names; you can edit your own name/phone;
-- the Owner can edit anyone (role changes guarded by trigger above).
create policy "team can see team" on public.profiles
  for select to authenticated using (private.is_active_user() or id = auth.uid());
create policy "edit own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "owner edits anyone" on public.profiles
  for update to authenticated using (private.is_owner()) with check (private.is_owner());

-- Owner + Manager only
create policy "admins: packages" on public.packages
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "admins: clients" on public.clients
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "admins: client packages" on public.client_packages
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "admins: equipment" on public.equipment
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "admins: status log" on public.shoot_status_log
  for select to authenticated using (private.is_admin());

-- Shoots: admins everything; staff read their own (changes only via Mark as Shot).
create policy "admins: shoots" on public.shoots
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "staff: own shoots" on public.shoots
  for select to authenticated using (private.is_on_shoot(id));

create policy "admins: shoot staff" on public.shoot_staff
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "staff: own assignments" on public.shoot_staff
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());

create policy "admins: shoot equipment" on public.shoot_equipment
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- Reports + expenses: admins read all; staff read the ones for their shoots.
-- Inserts only happen through mark_as_shot().
create policy "read shoot reports" on public.shoot_reports
  for select to authenticated using (private.is_admin() or private.is_on_shoot(shoot_id));
create policy "read shoot expenses" on public.shoot_expenses
  for select to authenticated using (private.is_admin() or private.is_on_shoot(shoot_id));
create policy "owner decides expenses" on public.shoot_expenses
  for update to authenticated using (private.is_owner()) with check (private.is_owner());

-- Tasks: admins everything; staff see their own.
create policy "admins: tasks" on public.tasks
  for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "staff: own tasks" on public.tasks
  for select to authenticated using (editor_id = auth.uid() and private.is_active_user());

-- Notifications: your own only.
create policy "own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "mark own notifications read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Bill photos (private storage) ---------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bills', 'bills', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do nothing;

create policy "upload own bill photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bills' and (storage.foldername(name))[1] = auth.uid()::text
              and private.is_active_user());
create policy "see bill photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'bills' and (private.is_admin()
         or (storage.foldername(name))[1] = auth.uid()::text));
