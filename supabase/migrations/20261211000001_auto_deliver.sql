-- =====================================================================
-- Marktr Studio - shoot follows its editing tasks automatically
--   * An editing task for the shoot moves to In progress -> shoot: Shot -> Editing
--   * Every task for the shoot is approved as Done      -> shoot: Delivered
--     (so it drops off "Edits pending" on the dashboard)
-- Reopening a task later does not move the shoot back.
-- =====================================================================

create or replace function private.shoot_follows_tasks()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_status public.shoot_status;
begin
  if new.shoot_id is null or new.status is not distinct from old.status then
    return null;
  end if;
  select status into v_status from public.shoots where id = new.shoot_id for update;

  if new.status = 'in_progress' and v_status = 'shot' then
    update public.shoots set status = 'editing' where id = new.shoot_id;
  elsif new.status = 'done' and v_status in ('shot', 'editing', 'client_review')
        and not exists (select 1 from public.tasks
                        where shoot_id = new.shoot_id and status <> 'done') then
    update public.shoots set status = 'delivered' where id = new.shoot_id;
  end if;
  return null;
end $$;

create trigger shoot_follows_tasks
  after update of status on public.tasks
  for each row execute function private.shoot_follows_tasks();
