-- =====================================================================
-- Marktr Studio - Phase 3 database
-- Staff pay details, client handling pay, per-shoot pay, overtime,
-- leave, advances, bonuses, expense pay-back and salary slips.
--
-- Salary for a month =
--     Fixed salary
--   + Client pay      (monthly amount for each client the person handles,
--                      only if that client has a package that month)
--   + Per-shoot pay   (owner-approved)
--   + Overtime        (owner-approved)
--   + Bonus
--   + Expense pay-back (owner-approved shoot expenses they paid themselves)
--   - Advance cut
--   - Unpaid leave    (fixed salary / days in month x unpaid days)
--   +/- Adjustment    (owner, with a reason)
--
-- Who can do what:
--   Owner   - everything
--   Manager - sees leave dates (for planning shoots). No pay amounts at all.
--   Staff   - their own leave, overtime claims, advances and finalised slips.
--             Can request leave and claim overtime. Can't approve anything.
-- A finalised slip is a frozen copy: later changes never alter it.
-- =====================================================================

-- ---------- Types ----------------------------------------------------------
create type public.approval_status as enum ('waiting', 'approved', 'rejected');
create type public.leave_status    as enum ('requested', 'approved', 'rejected');
create type public.slip_status     as enum ('finalised', 'paid');

-- ---------- Pay details (one row per person who gets paid) ----------------
create table public.staff_pay (
  staff_id              uuid primary key references public.profiles (id) on delete cascade,
  fixed_salary          numeric(12, 2) not null default 0 check (fixed_salary >= 0),
  per_shoot_rate        numeric(12, 2) not null default 0 check (per_shoot_rate >= 0),
  overtime_rate         numeric(12, 2) not null default 0 check (overtime_rate >= 0),   -- per hour
  normal_shoot_hours    numeric(4, 2)  not null default 8 check (normal_shoot_hours > 0 and normal_shoot_hours <= 24),
  paid_leaves_per_month numeric(4, 1)  not null default 0 check (paid_leaves_per_month >= 0 and paid_leaves_per_month <= 31),
  joining_date          date,
  pay_upi               text,
  bank_name             text,
  account_number        text,
  ifsc                  text,
  pan                   text,
  notes                 text,
  is_sample             boolean not null default false,
  updated_at            timestamptz not null default now()
);

-- ---------- Client handling: monthly pay per client ------------------------
create table public.client_handlers (
  id              uuid primary key default gen_random_uuid(),
  staff_id        uuid not null references public.profiles (id) on delete cascade,
  client_id       uuid not null references public.clients (id) on delete cascade,
  monthly_amount  numeric(12, 2) not null check (monthly_amount >= 0),
  start_date      date not null default (now() at time zone 'Asia/Kolkata')::date,
  end_date        date,
  notes           text,
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index on public.client_handlers (staff_id);
create index on public.client_handlers (client_id);

-- ---------- Salary slips (frozen when the owner finalises a month) ---------
create table public.salary_slips (
  id                    uuid primary key default gen_random_uuid(),
  slip_no               text not null unique,              -- e.g. MKT/SAL/2026-27/001
  financial_year        text not null,
  seq                   integer not null,
  staff_id              uuid not null references public.profiles (id) on delete cascade,
  month                 date not null check (extract(day from month) = 1),
  staff_name            text not null,
  staff_role            public.app_role not null,
  lines                 jsonb not null default '[]',       -- [{kind, label, amount}]
  notes                 jsonb not null default '[]',
  days_in_month         integer not null,
  leave_days            numeric(4, 1) not null default 0,
  paid_leave_allowance  numeric(4, 1) not null default 0,
  unpaid_days           numeric(4, 1) not null default 0,
  earnings              numeric(12, 2) not null default 0,
  deductions            numeric(12, 2) not null default 0,
  payable               numeric(12, 2) not null default 0,
  pay_upi               text,
  bank_name             text,
  account_number        text,
  ifsc                  text,
  status                public.slip_status not null default 'finalised',
  finalised_by          uuid references public.profiles (id),
  finalised_at          timestamptz not null default now(),
  paid_on               date,
  paid_mode             public.payment_mode,
  paid_ref              text,
  is_sample             boolean not null default false,
  unique (staff_id, month),
  unique (financial_year, seq)
);

-- ---------- Per-shoot pay (created automatically when a shoot is Shot) -----
create table public.shoot_pay (
  id           uuid primary key default gen_random_uuid(),
  shoot_id     uuid not null references public.shoots (id) on delete cascade,
  staff_id     uuid not null references public.profiles (id) on delete cascade,
  amount       numeric(12, 2) not null check (amount >= 0),
  status       public.approval_status not null default 'waiting',
  decided_by   uuid references public.profiles (id),
  decided_at   timestamptz,
  slip_id      uuid references public.salary_slips (id) on delete set null,
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (shoot_id, staff_id)
);
create index on public.shoot_pay (staff_id, status);

-- ---------- Overtime (automatic from shoot times, or claimed) ---------------
create table public.overtime (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references public.profiles (id) on delete cascade,
  shoot_id     uuid references public.shoots (id) on delete set null,
  work_date    date not null,
  hours        numeric(5, 2) not null check (hours > 0 and hours <= 24),
  amount       numeric(12, 2) not null default 0 check (amount >= 0),
  reason       text not null,
  source       text not null default 'claim' check (source in ('auto', 'claim')),
  status       public.approval_status not null default 'waiting',
  created_by   uuid references public.profiles (id),
  decided_by   uuid references public.profiles (id),
  decided_at   timestamptz,
  slip_id      uuid references public.salary_slips (id) on delete set null,
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now()
);
create index on public.overtime (staff_id, status);
create unique index overtime_one_auto_per_shoot on public.overtime (shoot_id, staff_id) where source = 'auto';

-- ---------- Leave ------------------------------------------------------------
create table public.leaves (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references public.profiles (id) on delete cascade,
  from_date    date not null,
  to_date      date not null,
  half_day     boolean not null default false,
  reason       text,
  status       public.leave_status not null default 'requested',
  requested_by uuid references public.profiles (id),
  decided_by   uuid references public.profiles (id),
  decided_at   timestamptz,
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now(),
  check (to_date >= from_date),
  check (not half_day or from_date = to_date)
);
create index on public.leaves (staff_id);
create index on public.leaves (from_date, to_date);

-- ---------- Advances -----------------------------------------------------------
create table public.advances (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references public.profiles (id) on delete cascade,
  amount       numeric(12, 2) not null check (amount > 0),
  given_on     date not null default (now() at time zone 'Asia/Kolkata')::date,
  monthly_cut  numeric(12, 2) check (monthly_cut is null or monthly_cut > 0),  -- null = cut it all next slip
  mode         public.payment_mode not null default 'upi',
  note         text,
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now()
);
create index on public.advances (staff_id);

create table public.advance_recoveries (
  id          uuid primary key default gen_random_uuid(),
  advance_id  uuid not null references public.advances (id) on delete cascade,
  slip_id     uuid not null references public.salary_slips (id) on delete cascade,
  amount      numeric(12, 2) not null check (amount > 0)
);
create index on public.advance_recoveries (advance_id);

-- ---------- Bonuses -----------------------------------------------------------
create table public.bonuses (
  id          uuid primary key default gen_random_uuid(),
  staff_id    uuid not null references public.profiles (id) on delete cascade,
  month       date not null check (extract(day from month) = 1),
  amount      numeric(12, 2) not null check (amount > 0),
  reason      text not null,
  slip_id     uuid references public.salary_slips (id) on delete set null,
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on public.bonuses (staff_id);

-- ---------- Shoot expenses: pay-back on the salary slip -------------------------
alter table public.shoot_expenses
  add column decided_by uuid references public.profiles (id),
  add column decided_at timestamptz,
  add column slip_id    uuid references public.salary_slips (id) on delete set null;

-- ---------- Nothing on a finalised slip can change ------------------------------
create or replace function private.guard_slip_items()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.slip_id is not null and exists (select 1 from public.salary_slips where id = old.slip_id) then
      raise exception 'This is already on a finalised salary slip, so it can''t be removed. Reopen the slip first.';
    end if;
    return old;
  end if;
  -- Linking to / unlinking from a slip is fine; changing the money afterwards is not.
  if old.slip_id is not null and new.slip_id is not null
     and (to_jsonb(new) - 'slip_id') is distinct from (to_jsonb(old) - 'slip_id') then
    raise exception 'This is already on a finalised salary slip, so it can''t be changed. Reopen the slip first.';
  end if;
  return new;
end $$;

create trigger guard_slip_items before update or delete on public.shoot_pay
  for each row execute function private.guard_slip_items();
create trigger guard_slip_items before update or delete on public.overtime
  for each row execute function private.guard_slip_items();
create trigger guard_slip_items before update or delete on public.bonuses
  for each row execute function private.guard_slip_items();
create trigger guard_slip_items before update or delete on public.shoot_expenses
  for each row execute function private.guard_slip_items();

create or replace function private.guard_advance()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.advance_recoveries where advance_id = old.id) then
    if tg_op = 'DELETE' then
      raise exception 'Part of this advance has already been cut from a salary slip, so it can''t be removed.';
    end if;
    if new.amount < (select sum(amount) from public.advance_recoveries where advance_id = old.id) then
      raise exception 'The advance can''t be less than what has already been cut from salary.';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger guard_advance before update or delete on public.advances
  for each row execute function private.guard_advance();

create or replace function private.touch_staff_pay()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch_staff_pay before update on public.staff_pay
  for each row execute function private.touch_staff_pay();

-- Only the owner may mark a slip paid / unpaid, and nothing else on it changes.
create or replace function private.guard_salary_slip()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (to_jsonb(new) - array['status', 'paid_on', 'paid_mode', 'paid_ref'])
     is distinct from (to_jsonb(old) - array['status', 'paid_on', 'paid_mode', 'paid_ref']) then
    raise exception 'A finalised salary slip can''t be edited. Reopen it to make changes.';
  end if;
  return new;
end $$;
create trigger guard_salary_slip before update on public.salary_slips
  for each row execute function private.guard_salary_slip();

-- ---------- Small helpers -----------------------------------------------------
create or replace function private.notify(p_user uuid, p_message text, p_link text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, message, link)
  select p_user, p_message, p_link where p_user is not null and p_user is distinct from auth.uid()
$$;

create or replace function private.notify_owners(p_message text, p_link text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, message, link)
  select id, p_message, p_link from public.profiles
  where role = 'owner' and is_active and id is distinct from auth.uid()
$$;

create or replace function private.inr(n numeric)
returns text language sql immutable
as $$ select '₹' || to_char(round(n), 'FM99,99,99,999') $$;

-- ---------- Shoot becomes Shot -> per-shoot pay + automatic overtime ----------
create or replace function private.shoot_pay_on_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_rep   public.shoot_reports;
  v_hours numeric;
begin
  if new.status = 'shot' and old.status = 'pending' then
    insert into public.shoot_pay (shoot_id, staff_id, amount, is_sample)
    select new.id, ss.staff_id, sp.per_shoot_rate, new.is_sample
    from public.shoot_staff ss join public.staff_pay sp on sp.staff_id = ss.staff_id
    where ss.shoot_id = new.id and sp.per_shoot_rate > 0
    on conflict (shoot_id, staff_id) do nothing;

    select * into v_rep from public.shoot_reports where shoot_id = new.id and superseded_at is null;
    if found then
      v_hours := round((extract(epoch from (v_rep.actual_end - v_rep.actual_start)) / 3600.0)::numeric, 2);
      insert into public.overtime (staff_id, shoot_id, work_date, hours, amount, reason, source, is_sample)
      select ss.staff_id, new.id, new.shoot_date, v_hours - sp.normal_shoot_hours,
             round((v_hours - sp.normal_shoot_hours) * sp.overtime_rate),
             'Shoot ran ' || trim_scale(v_hours) || ' h (normal ' || trim_scale(sp.normal_shoot_hours) || ' h)',
             'auto', new.is_sample
      from public.shoot_staff ss join public.staff_pay sp on sp.staff_id = ss.staff_id
      where ss.shoot_id = new.id and sp.overtime_rate > 0 and v_hours > sp.normal_shoot_hours
        and not exists (select 1 from public.overtime o
                        where o.shoot_id = new.id and o.staff_id = ss.staff_id and o.source = 'auto');
    end if;
  elsif new.status = 'pending' and old.status <> 'pending' then
    -- Shoot reopened: take back pay that isn't on a slip yet.
    delete from public.shoot_pay where shoot_id = new.id and slip_id is null;
    delete from public.overtime where shoot_id = new.id and source = 'auto' and slip_id is null;
  end if;
  return null;
end $$;

create trigger shoot_pay_on_status
  after update of status on public.shoots
  for each row execute function private.shoot_pay_on_status();

-- ---------- Leave: request (staff) or add directly (owner) --------------------
create or replace function public.request_leave(
  p_from date, p_to date, p_half_day boolean default false, p_reason text default null,
  p_staff uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff uuid := coalesce(p_staff, auth.uid());
  v_owner boolean := private.is_owner();
  v_id uuid;
  v_name text;
begin
  if not private.is_active_user() then raise exception 'Please log in again.'; end if;
  if v_staff <> auth.uid() and not v_owner then
    raise exception 'You can only ask for leave for yourself.';
  end if;
  if p_from is null or p_to is null then raise exception 'Please pick the leave dates.'; end if;
  if p_to < p_from then raise exception 'The last day of leave can''t be before the first day.'; end if;
  if coalesce(p_half_day, false) and p_from <> p_to then raise exception 'A half day must be a single date.'; end if;
  if p_to - p_from > 60 then raise exception 'That''s more than 60 days. Please split it up or talk to the owner.'; end if;
  if exists (select 1 from public.leaves where staff_id = v_staff and status <> 'rejected'
             and from_date <= p_to and to_date >= p_from) then
    raise exception 'There''s already leave on some of these dates.';
  end if;

  insert into public.leaves (staff_id, from_date, to_date, half_day, reason, status, requested_by,
                             decided_by, decided_at)
  values (v_staff, p_from, p_to, coalesce(p_half_day, false), nullif(trim(p_reason), ''),
          case when v_owner then 'approved' else 'requested' end::public.leave_status, auth.uid(),
          case when v_owner then auth.uid() end, case when v_owner then now() end)
  returning id into v_id;

  if not v_owner then
    select full_name into v_name from public.profiles where id = v_staff;
    perform private.notify_owners(v_name || ' asked for leave: ' || to_char(p_from, 'FMDD Mon')
      || case when p_to > p_from then ' to ' || to_char(p_to, 'FMDD Mon') else '' end
      || case when p_half_day then ' (half day)' else '' end || '.', '/approvals');
  else
    perform private.notify(v_staff, 'Leave added for you: ' || to_char(p_from, 'FMDD Mon')
      || case when p_to > p_from then ' to ' || to_char(p_to, 'FMDD Mon') else '' end || '.', '/my-pay');
  end if;
  return v_id;
end $$;

-- ---------- Overtime claim --------------------------------------------------------
create or replace function public.claim_overtime(
  p_work_date date, p_hours numeric, p_reason text, p_shoot_id uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_rate numeric;
  v_id uuid;
  v_name text;
begin
  if not private.is_active_user() then raise exception 'Please log in again.'; end if;
  if p_work_date is null then raise exception 'Please pick the date.'; end if;
  if p_work_date > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'You can only claim overtime for a day that has already happened.';
  end if;
  if p_hours is null or p_hours <= 0 or p_hours > 24 then
    raise exception 'Please enter the extra hours (for example 1.5).';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Please write why you worked extra.'; end if;
  if p_shoot_id is not null and not (private.is_on_shoot(p_shoot_id) or private.is_admin()) then
    raise exception 'You were not on that shoot.';
  end if;

  select overtime_rate into v_rate from public.staff_pay where staff_id = auth.uid();
  insert into public.overtime (staff_id, shoot_id, work_date, hours, amount, reason, source, created_by)
  values (auth.uid(), p_shoot_id, p_work_date, round(p_hours, 2), round(p_hours * coalesce(v_rate, 0)),
          trim(p_reason), 'claim', auth.uid())
  returning id into v_id;

  select full_name into v_name from public.profiles where id = auth.uid();
  perform private.notify_owners(v_name || ' claimed ' || trim_scale(round(p_hours, 2)) || ' h overtime for '
    || to_char(p_work_date, 'FMDD Mon') || '.', '/approvals');
  return v_id;
end $$;

-- ---------- Owner approves / rejects -------------------------------------------
create or replace function public.decide_item(
  p_kind text, p_id uuid, p_approve boolean, p_amount numeric default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff uuid;
  v_what  text;
  v_amt   numeric;
  v_word  text := case when p_approve then 'approved' else 'not approved' end;
begin
  if not private.is_owner() then raise exception 'Only the owner can approve this.'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'The amount can''t be negative.'; end if;

  if p_kind = 'shoot_pay' then
    update public.shoot_pay sp
       set status = case when p_approve then 'approved' else 'rejected' end::public.approval_status,
           amount = coalesce(round(p_amount), sp.amount), decided_by = auth.uid(), decided_at = now()
     where sp.id = p_id and sp.slip_id is null
    returning sp.staff_id, sp.amount,
      'Shoot pay for ' || (select c.business_name || ', ' || to_char(s.shoot_date, 'FMDD Mon')
                            from public.shoots s join public.clients c on c.id = s.client_id where s.id = sp.shoot_id)
      into v_staff, v_amt, v_what;
  elsif p_kind = 'overtime' then
    update public.overtime o
       set status = case when p_approve then 'approved' else 'rejected' end::public.approval_status,
           amount = coalesce(round(p_amount), o.amount), decided_by = auth.uid(), decided_at = now()
     where o.id = p_id and o.slip_id is null
    returning o.staff_id, o.amount, 'Overtime on ' || to_char(o.work_date, 'FMDD Mon') into v_staff, v_amt, v_what;
  elsif p_kind = 'expense' then
    if p_amount is not null and p_amount = 0 and p_approve then
      raise exception 'To pay nothing back, choose Reject instead.';
    end if;
    update public.shoot_expenses e
       set approved = p_approve, amount = coalesce(round(p_amount, 2), e.amount),
           decided_by = auth.uid(), decided_at = now()
     where e.id = p_id and e.slip_id is null
    returning e.added_by, e.amount, 'Expense "' || e.description || '"' into v_staff, v_amt, v_what;
  elsif p_kind = 'leave' then
    update public.leaves l
       set status = case when p_approve then 'approved' else 'rejected' end::public.leave_status,
           decided_by = auth.uid(), decided_at = now()
     where l.id = p_id
    returning l.staff_id, null::numeric,
      'Leave ' || to_char(l.from_date, 'FMDD Mon') || case when l.to_date > l.from_date then ' to ' || to_char(l.to_date, 'FMDD Mon') else '' end
      into v_staff, v_amt, v_what;
  else
    raise exception 'Unknown item.';
  end if;

  if v_staff is null then
    raise exception 'This is already on a finalised salary slip (or was removed), so it can''t be changed.';
  end if;
  perform private.notify(v_staff, v_what || ' was ' || v_word
    || case when p_approve and v_amt is not null then ' (' || private.inr(v_amt) || ').' else '.' end, '/my-pay');
end $$;

-- ---------- The salary calculation ----------------------------------------------
-- Returns a breakdown for one person and month. Items already on an earlier
-- slip are skipped; approved items from earlier months that missed their slip
-- are picked up here, so nothing is ever lost.
create or replace function private.salary_calc(p_staff uuid, p_month date)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_start   date := date_trunc('month', p_month)::date;
  v_end     date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  v_days    int;
  v_pay     public.staff_pay;
  v_fixed   numeric := 0;
  v_allow   numeric := 0;
  v_lines   jsonb := '[]';
  v_notes   jsonb := '[]';
  v_leave   numeric := 0;
  v_unpaid  numeric := 0;
  v_cut     numeric;
  v_waiting int;
  r record;
begin
  v_days := extract(day from v_end)::int;
  select * into v_pay from public.staff_pay where staff_id = p_staff;
  if found then
    v_fixed := coalesce(v_pay.fixed_salary, 0);
    v_allow := coalesce(v_pay.paid_leaves_per_month, 0);
  end if;

  if v_fixed > 0 then
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'kind', 'fixed', 'label', 'Fixed salary', 'amount', round(v_fixed)));
  end if;

  -- Client pay
  for r in
    -- One line per client: if the amount changed during the month, the newest amount is used.
    select * from (
      select distinct on (h.client_id) h.id, c.business_name, h.monthly_amount,
             exists (select 1 from public.client_packages cp
                     where cp.client_id = h.client_id and cp.start_date <= v_end
                       and coalesce(cp.end_date, v_end) >= v_start) as has_package
      from public.client_handlers h join public.clients c on c.id = h.client_id
      where h.staff_id = p_staff and h.start_date <= v_end and coalesce(h.end_date, v_end) >= v_start
      order by h.client_id, h.start_date desc, h.created_at desc
    ) x order by x.business_name
  loop
    if r.has_package then
      if r.monthly_amount > 0 then
        v_lines := v_lines || jsonb_build_array(jsonb_build_object(
          'kind', 'client', 'ref', r.id, 'label', 'Client: ' || r.business_name, 'amount', round(r.monthly_amount)));
      end if;
    else
      v_notes := v_notes || to_jsonb(r.business_name || ' had no package this month, so no client pay for it.');
    end if;
  end loop;

  -- Per-shoot pay
  for r in
    select sp.id, sp.amount, c.business_name, s.shoot_date
    from public.shoot_pay sp join public.shoots s on s.id = sp.shoot_id join public.clients c on c.id = s.client_id
    where sp.staff_id = p_staff and sp.status = 'approved' and sp.slip_id is null and s.shoot_date <= v_end
    order by s.shoot_date
  loop
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'kind', 'shoot', 'ref', r.id,
      'label', 'Shoot: ' || r.business_name || ', ' || to_char(r.shoot_date, 'FMDD Mon'), 'amount', round(r.amount)));
  end loop;

  -- Overtime
  for r in
    select o.id, o.amount, o.hours, o.work_date
    from public.overtime o
    where o.staff_id = p_staff and o.status = 'approved' and o.slip_id is null and o.work_date <= v_end
    order by o.work_date
  loop
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'kind', 'overtime', 'ref', r.id,
      'label', 'Overtime: ' || trim_scale(r.hours) || ' h on ' || to_char(r.work_date, 'FMDD Mon'), 'amount', round(r.amount)));
  end loop;

  -- Bonus
  for r in
    select b.id, b.amount, b.reason from public.bonuses b
    where b.staff_id = p_staff and b.slip_id is null and b.month <= v_start
    order by b.month, b.created_at
  loop
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'kind', 'bonus', 'ref', r.id, 'label', 'Bonus: ' || r.reason, 'amount', round(r.amount)));
  end loop;

  -- Expense pay-back
  for r in
    select e.id, e.amount, e.description, c.business_name, s.shoot_date
    from public.shoot_expenses e join public.shoots s on s.id = e.shoot_id join public.clients c on c.id = s.client_id
    where e.added_by = p_staff and e.approved and e.slip_id is null and s.shoot_date <= v_end
    order by s.shoot_date
  loop
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'kind', 'expense', 'ref', r.id,
      'label', 'Expense pay-back: ' || r.description || ' (' || r.business_name || ', ' || to_char(r.shoot_date, 'FMDD Mon') || ')',
      'amount', round(r.amount)));
  end loop;

  -- Unpaid leave (from fixed salary only)
  select coalesce(sum(case when l.half_day then 0.5
                           else least(l.to_date, v_end) - greatest(l.from_date, v_start) + 1 end), 0)
    into v_leave
  from public.leaves l
  where l.staff_id = p_staff and l.status = 'approved' and l.from_date <= v_end and l.to_date >= v_start;
  v_unpaid := greatest(v_leave - v_allow, 0);
  if v_unpaid > 0 and v_fixed > 0 then
    v_cut := round(v_fixed / v_days * v_unpaid);
    if v_cut > 0 then
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'kind', 'leave',
        'label', 'Unpaid leave: ' || trim_scale(v_unpaid) || case when v_unpaid = 1 then ' day' else ' days' end
                 || ' (' || private.inr(v_fixed) || ' ÷ ' || v_days || ' days)',
        'amount', -v_cut));
    end if;
  end if;

  -- Advance cut
  for r in
    select a.id, a.given_on, a.monthly_cut,
           a.amount - coalesce((select sum(x.amount) from public.advance_recoveries x where x.advance_id = a.id), 0) as outstanding
    from public.advances a
    where a.staff_id = p_staff and a.given_on <= v_end
    order by a.given_on, a.created_at
  loop
    if r.outstanding > 0 then
      v_cut := least(coalesce(r.monthly_cut, r.outstanding), r.outstanding);
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'kind', 'advance', 'ref', r.id, 'outstanding', r.outstanding,
        'label', 'Advance cut (given ' || to_char(r.given_on, 'FMDD Mon YYYY') || ', ' || private.inr(r.outstanding) || ' still owed)',
        'amount', -round(v_cut)));
    end if;
  end loop;

  select count(*) into v_waiting from (
    select 1 from public.shoot_pay sp join public.shoots s on s.id = sp.shoot_id
      where sp.staff_id = p_staff and sp.status = 'waiting' and s.shoot_date <= v_end
    union all
    select 1 from public.overtime o where o.staff_id = p_staff and o.status = 'waiting' and o.work_date <= v_end
    union all
    select 1 from public.shoot_expenses e join public.shoots s on s.id = e.shoot_id
      where e.added_by = p_staff and e.approved is null and s.shoot_date <= v_end
    union all
    select 1 from public.leaves l where l.staff_id = p_staff and l.status = 'requested'
      and l.from_date <= v_end and l.to_date >= v_start
  ) w;
  if v_waiting > 0 then
    v_notes := v_notes || to_jsonb(v_waiting || case when v_waiting = 1 then ' item is' else ' items are' end
      || ' still waiting for your approval. Approve them first if they belong on this slip.');
  end if;

  return jsonb_build_object(
    'month', v_start, 'days_in_month', v_days, 'has_pay_details', v_pay.staff_id is not null,
    'leave_days', v_leave, 'paid_leave_allowance', v_allow, 'unpaid_days', v_unpaid,
    'waiting', v_waiting, 'lines', v_lines, 'notes', v_notes,
    'payable', (select coalesce(sum((x ->> 'amount')::numeric), 0) from jsonb_array_elements(v_lines) x));
end $$;

-- Owner: everyone's salary for a month (draft numbers, or the slip once finalised).
create or replace function public.salary_preview(p_month date, p_staff uuid default null)
returns table (staff_id uuid, full_name text, role public.app_role, is_active boolean,
               slip_id uuid, slip_no text, slip_status public.slip_status, payable numeric, calc jsonb)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.is_owner() then raise exception 'Only the owner can see salaries.'; end if;
  return query
  select p.id, p.full_name, p.role, p.is_active, s.id, s.slip_no, s.status,
         coalesce(s.payable, (x.c ->> 'payable')::numeric), x.c
  from public.profiles p
  left join public.salary_slips s on s.staff_id = p.id and s.month = date_trunc('month', p_month)::date
  left join lateral (select private.salary_calc(p.id, p_month) as c where s.id is null) x on true
  where (p_staff is null or p.id = p_staff)
    and (s.id is not null
         or (p.is_active and exists (select 1 from public.staff_pay sp where sp.staff_id = p.id))
         or p.id = p_staff)
  order by p.full_name;
end $$;

-- Owner: freeze a month into a salary slip.
create or replace function public.finalise_salary(
  p_staff uuid, p_month date, p_adjustment numeric default 0, p_adjustment_note text default null,
  p_advance_cuts jsonb default '{}'::jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_start   date := date_trunc('month', p_month)::date;
  v_calc    jsonb;
  v_lines   jsonb := '[]';
  v_line    jsonb;
  v_amt     numeric;
  v_payable numeric;
  v_fy      text;
  v_seq     int;
  v_prefix  text;
  v_person  public.profiles;
  v_pay     public.staff_pay;
  v_id      uuid;
begin
  if not private.is_owner() then raise exception 'Only the owner can finalise salaries.'; end if;
  if v_start > date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date then
    raise exception 'You can''t finalise a month that hasn''t started yet.';
  end if;
  select * into v_person from public.profiles where id = p_staff;
  if not found then raise exception 'Person not found.'; end if;
  if exists (select 1 from public.salary_slips where staff_id = p_staff and month = v_start) then
    raise exception 'This month is already finalised for %.', v_person.full_name;
  end if;

  v_calc := private.salary_calc(p_staff, v_start);

  for v_line in select * from jsonb_array_elements(v_calc -> 'lines') loop
    if v_line ->> 'kind' = 'advance' and coalesce(p_advance_cuts, '{}'::jsonb) ? (v_line ->> 'ref') then
      v_amt := round(coalesce(nullif(p_advance_cuts ->> (v_line ->> 'ref'), '')::numeric, 0));
      if v_amt < 0 then raise exception 'The advance cut can''t be negative.'; end if;
      if v_amt > (v_line ->> 'outstanding')::numeric then
        raise exception 'The advance cut can''t be more than what is still owed (%).',
          private.inr((v_line ->> 'outstanding')::numeric);
      end if;
      if v_amt = 0 then continue; end if;
      v_line := jsonb_set(v_line, '{amount}', to_jsonb(-v_amt));
    end if;
    v_lines := v_lines || jsonb_build_array(v_line - 'outstanding');
  end loop;

  if round(coalesce(p_adjustment, 0)) <> 0 then
    if coalesce(trim(p_adjustment_note), '') = '' then
      raise exception 'Please write a reason for the adjustment (it prints on the slip).';
    end if;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'kind', 'adjustment', 'label', 'Adjustment: ' || trim(p_adjustment_note), 'amount', round(p_adjustment)));
  end if;

  select coalesce(sum((x ->> 'amount')::numeric), 0) into v_payable from jsonb_array_elements(v_lines) x;
  if v_payable < 0 then
    raise exception 'The amount to pay would be below ₹0 (%). Reduce the advance cut or the adjustment.', private.inr(v_payable);
  end if;

  v_fy := private.financial_year(v_start);
  perform pg_advisory_xact_lock(hashtext('marktr_salary_no_' || v_fy));
  select coalesce(max(seq), 0) + 1 into v_seq from public.salary_slips where financial_year = v_fy;
  select invoice_prefix into v_prefix from public.agency_settings where id = 1;
  select * into v_pay from public.staff_pay where staff_id = p_staff;

  insert into public.salary_slips (
    slip_no, financial_year, seq, staff_id, month, staff_name, staff_role, lines, notes,
    days_in_month, leave_days, paid_leave_allowance, unpaid_days, earnings, deductions, payable,
    pay_upi, bank_name, account_number, ifsc, finalised_by, is_sample)
  values (
    coalesce(v_prefix, 'MKT') || '/SAL/' || v_fy || '/' || lpad(v_seq::text, 3, '0'), v_fy, v_seq,
    p_staff, v_start, v_person.full_name, v_person.role, v_lines,
    coalesce((select jsonb_agg(n) from jsonb_array_elements(v_calc -> 'notes') n
              where n #>> '{}' not like '%waiting for your approval%'), '[]'),
    (v_calc ->> 'days_in_month')::int, (v_calc ->> 'leave_days')::numeric,
    (v_calc ->> 'paid_leave_allowance')::numeric, (v_calc ->> 'unpaid_days')::numeric,
    (select coalesce(sum((x ->> 'amount')::numeric), 0) from jsonb_array_elements(v_lines) x where (x ->> 'amount')::numeric > 0),
    (select coalesce(-sum((x ->> 'amount')::numeric), 0) from jsonb_array_elements(v_lines) x where (x ->> 'amount')::numeric < 0),
    v_payable, v_pay.pay_upi, v_pay.bank_name, v_pay.account_number, v_pay.ifsc, auth.uid(),
    v_person.is_sample)
  returning id into v_id;

  update public.shoot_pay set slip_id = v_id
   where id in (select (x ->> 'ref')::uuid from jsonb_array_elements(v_lines) x where x ->> 'kind' = 'shoot');
  update public.overtime set slip_id = v_id
   where id in (select (x ->> 'ref')::uuid from jsonb_array_elements(v_lines) x where x ->> 'kind' = 'overtime');
  update public.bonuses set slip_id = v_id
   where id in (select (x ->> 'ref')::uuid from jsonb_array_elements(v_lines) x where x ->> 'kind' = 'bonus');
  update public.shoot_expenses set slip_id = v_id
   where id in (select (x ->> 'ref')::uuid from jsonb_array_elements(v_lines) x where x ->> 'kind' = 'expense');
  insert into public.advance_recoveries (advance_id, slip_id, amount)
  select (x ->> 'ref')::uuid, v_id, -(x ->> 'amount')::numeric
  from jsonb_array_elements(v_lines) x where x ->> 'kind' = 'advance';

  perform private.notify(p_staff, 'Your salary slip for ' || to_char(v_start, 'FMMonth YYYY') || ' is ready: '
    || private.inr(v_payable) || '.', '/my-pay');
  return v_id;
end $$;

-- Owner: undo a finalised (not yet paid) slip. Its items go back to the draft.
create or replace function public.reopen_salary(p_slip uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_slip public.salary_slips;
begin
  if not private.is_owner() then raise exception 'Only the owner can reopen a salary slip.'; end if;
  select * into v_slip from public.salary_slips where id = p_slip for update;
  if not found then raise exception 'Salary slip not found.'; end if;
  if v_slip.status = 'paid' then raise exception 'This slip is marked paid. Mark it unpaid first.'; end if;
  -- Items on the slip are unlinked automatically (on delete set null); advance cuts are removed.
  delete from public.salary_slips where id = p_slip;
end $$;

create or replace function public.set_salary_paid(
  p_slip uuid, p_paid boolean, p_paid_on date default null, p_mode public.payment_mode default 'upi',
  p_ref text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_slip public.salary_slips;
begin
  if not private.is_owner() then raise exception 'Only the owner can mark salaries paid.'; end if;
  if p_paid then
    update public.salary_slips
       set status = 'paid', paid_on = coalesce(p_paid_on, (now() at time zone 'Asia/Kolkata')::date),
           paid_mode = coalesce(p_mode, 'upi'), paid_ref = nullif(trim(p_ref), '')
     where id = p_slip returning * into v_slip;
    if found then
      perform private.notify(v_slip.staff_id, 'Salary for ' || to_char(v_slip.month, 'FMMonth YYYY') || ' paid: '
        || private.inr(v_slip.payable) || '.', '/my-pay');
    end if;
  else
    update public.salary_slips set status = 'finalised', paid_on = null, paid_mode = null, paid_ref = null
     where id = p_slip returning * into v_slip;
  end if;
  if v_slip.id is null then raise exception 'Salary slip not found.'; end if;
end $$;

-- ---------- Leave clashes for the booking warning ------------------------------
create or replace function public.leave_clashes(p_date date, p_staff_ids uuid[])
returns table (name text, from_date date, to_date date, half_day boolean, status public.leave_status)
language sql stable security definer set search_path = ''
as $$
  select p.full_name, l.from_date, l.to_date, l.half_day, l.status
  from public.leaves l join public.profiles p on p.id = l.staff_id
  where private.is_admin() and l.status <> 'rejected'
    and p_date between l.from_date and l.to_date
    and l.staff_id = any (coalesce(p_staff_ids, '{}'))
$$;

-- ---------- Function permissions ------------------------------------------------
revoke all on function public.request_leave, public.claim_overtime, public.decide_item,
  public.salary_preview, public.finalise_salary, public.reopen_salary, public.set_salary_paid,
  public.leave_clashes from public, anon;
grant execute on function public.request_leave, public.claim_overtime, public.decide_item,
  public.salary_preview, public.finalise_salary, public.reopen_salary, public.set_salary_paid,
  public.leave_clashes to authenticated;
revoke all on function private.salary_calc(uuid, date) from public, anon, authenticated;
grant execute on all functions in schema private to authenticated;
revoke execute on function private.salary_calc(uuid, date) from authenticated;

-- ---------- Row level security ----------------------------------------------------
alter table public.staff_pay          enable row level security;
alter table public.client_handlers    enable row level security;
alter table public.salary_slips       enable row level security;
alter table public.shoot_pay          enable row level security;
alter table public.overtime           enable row level security;
alter table public.leaves             enable row level security;
alter table public.advances           enable row level security;
alter table public.advance_recoveries enable row level security;
alter table public.bonuses            enable row level security;

revoke all on public.staff_pay, public.client_handlers, public.salary_slips, public.shoot_pay,
  public.overtime, public.leaves, public.advances, public.advance_recoveries, public.bonuses from anon;

-- Owner only: pay details and client handling amounts
create policy "owner: staff pay" on public.staff_pay
  for all to authenticated using (private.is_owner()) with check (private.is_owner());
create policy "owner: client handlers" on public.client_handlers
  for all to authenticated using (private.is_owner()) with check (private.is_owner());

-- Slips: owner reads all and marks paid (changes go through the functions above);
-- each person reads their own.
create policy "owner: read slips" on public.salary_slips
  for select to authenticated using (private.is_owner());
create policy "own slips" on public.salary_slips
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());

-- Shoot pay and overtime: owner reads all; people read their own.
-- New rows come from the shoot trigger / claim_overtime; decisions from decide_item.
create policy "owner: read shoot pay" on public.shoot_pay
  for select to authenticated using (private.is_owner());
create policy "own shoot pay" on public.shoot_pay
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());
create policy "owner: read overtime" on public.overtime
  for select to authenticated using (private.is_owner());
create policy "own overtime" on public.overtime
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());
create policy "withdraw own waiting overtime" on public.overtime
  for delete to authenticated using (staff_id = auth.uid() and status = 'waiting' and private.is_active_user());
create policy "owner: delete overtime" on public.overtime
  for delete to authenticated using (private.is_owner());

-- Leave: owner + manager see everyone's dates; people see their own.
-- New leave goes through request_leave(); decisions through decide_item().
create policy "admins: read leave" on public.leaves
  for select to authenticated using (private.is_admin());
create policy "own leave" on public.leaves
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());
create policy "cancel own requested leave" on public.leaves
  for delete to authenticated using (staff_id = auth.uid() and status = 'requested' and private.is_active_user());
create policy "owner: delete leave" on public.leaves
  for delete to authenticated using (private.is_owner());

-- Advances and bonuses: owner manages; people see their own.
create policy "owner: advances" on public.advances
  for all to authenticated using (private.is_owner()) with check (private.is_owner());
create policy "own advances" on public.advances
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());
create policy "owner: advance recoveries" on public.advance_recoveries
  for select to authenticated using (private.is_owner());
create policy "own advance recoveries" on public.advance_recoveries
  for select to authenticated using (private.is_active_user() and exists (
    select 1 from public.advances a where a.id = advance_id and a.staff_id = auth.uid()));
create policy "owner: bonuses" on public.bonuses
  for all to authenticated using (private.is_owner()) with check (private.is_owner());
create policy "own bonuses" on public.bonuses
  for select to authenticated using (staff_id = auth.uid() and private.is_active_user());
