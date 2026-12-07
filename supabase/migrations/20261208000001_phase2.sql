-- =====================================================================
-- Marktr Studio - Phase 2 database
-- Agency settings, bills (invoices), payments, dashboard numbers.
--
-- Who can do what:
--   Owner   - everything, incl. cancelling bills, deleting payments, settings
--   Manager - create/edit bills, record payments, read settings
--   Staff   - nothing here
-- Marktr is NOT GST-registered for now: bills carry no GST until the
-- "GST registered" switch in Settings is turned on.
-- =====================================================================

-- ---------- Agency settings (one row) -------------------------------------
create table public.agency_settings (
  id                   integer primary key default 1 check (id = 1),
  business_name        text not null default 'Marktr',
  tagline              text default 'The Future of Marketing',
  address              text,
  city                 text,
  state                text,
  phone                text,
  email                text,
  website              text,
  gst_registered       boolean not null default false,
  gst_number           text check (gst_number is null or gst_number ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  gst_rate             numeric(5, 2) not null default 18 check (gst_rate >= 0 and gst_rate <= 28),
  default_sac          text default '998361',
  bank_name            text,
  account_name         text,
  account_number       text,
  ifsc                 text,
  upi_id               text,
  invoice_prefix       text not null default 'MKT',
  payment_terms_days   integer not null default 7 check (payment_terms_days between 0 and 120),
  bill_footer          text default 'Thank you for working with Marktr.',
  updated_at           timestamptz not null default now()
);
insert into public.agency_settings (id) values (1);

alter table public.agency_settings enable row level security;
create policy "admins read settings" on public.agency_settings
  for select to authenticated using (private.is_admin());
create policy "owner edits settings" on public.agency_settings
  for update to authenticated using (private.is_owner()) with check (private.is_owner());

-- ---------- Bills ----------------------------------------------------------
create type public.invoice_status as enum ('draft', 'sent', 'cancelled');
create type public.payment_mode as enum ('upi', 'cash', 'bank_transfer', 'cheque', 'card', 'other');

create table public.invoices (
  id              uuid primary key default gen_random_uuid(),
  invoice_no      text not null unique,             -- e.g. MKT/2026-27/001
  financial_year  text not null,                    -- e.g. 2026-27 (April to March)
  seq             integer not null,
  client_id       uuid not null references public.clients (id),
  issue_date      date not null,
  due_date        date not null,
  bill_month      date,                             -- first day of the month this bill is for (optional)
  subtotal        numeric(12, 2) not null default 0,
  discount        numeric(12, 2) not null default 0 check (discount >= 0),
  tax_type        text not null default 'none' check (tax_type in ('none', 'cgst_sgst', 'igst')),
  tax_rate        numeric(5, 2) not null default 0,
  tax_amount      numeric(12, 2) not null default 0,
  total           numeric(12, 2) not null default 0,
  notes           text,
  status          public.invoice_status not null default 'draft',
  created_by      uuid references public.profiles (id),
  cancelled_by    uuid references public.profiles (id),
  cancelled_at    timestamptz,
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (financial_year, seq),
  check (due_date >= issue_date)
);
create index on public.invoices (client_id);

create table public.invoice_items (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete cascade,
  position    integer not null default 0,
  description text not null,
  sac         text,
  quantity    numeric(10, 2) not null default 1 check (quantity > 0),
  rate        numeric(12, 2) not null check (rate >= 0),
  amount      numeric(12, 2) generated always as (round(quantity * rate, 2)) stored
);
create index on public.invoice_items (invoice_id);

create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices (id),
  amount       numeric(12, 2) not null check (amount > 0),
  paid_on      date not null default (now() at time zone 'Asia/Kolkata')::date,
  mode         public.payment_mode not null default 'upi',
  reference    text,              -- UPI ref / cheque no.
  is_advance   boolean not null default false,
  notes        text,
  recorded_by  uuid references public.profiles (id) default auth.uid(),
  is_sample    boolean not null default false,
  created_at   timestamptz not null default now()
);
create index on public.payments (invoice_id);

-- Indian financial year for a date: 2026-12-08 -> '2026-27'
create or replace function private.financial_year(d date)
returns text language sql immutable
as $$
  select case when extract(month from d) >= 4
    then extract(year from d)::int || '-' || lpad(((extract(year from d)::int + 1) % 100)::text, 2, '0')
    else (extract(year from d)::int - 1) || '-' || lpad((extract(year from d)::int % 100)::text, 2, '0')
  end
$$;

-- ---------- Create / edit a bill (one step, totals worked out here) --------
-- p_items: [{description, sac, quantity, rate}]
create or replace function public.save_invoice(
  p_id         uuid,
  p_client_id  uuid,
  p_issue_date date,
  p_due_date   date,
  p_items      jsonb,
  p_discount   numeric default 0,
  p_notes      text default null,
  p_bill_month date default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_settings  public.agency_settings;
  v_client    public.clients;
  v_id        uuid := p_id;
  v_fy        text;
  v_seq       integer;
  v_item      jsonb;
  v_pos       integer := 0;
  v_subtotal  numeric;
  v_taxable   numeric;
  v_tax_type  text := 'none';
  v_tax_rate  numeric := 0;
  v_tax       numeric := 0;
begin
  if not private.is_admin() then
    raise exception 'Only the owner or a manager can create bills.';
  end if;
  select * into v_settings from public.agency_settings where id = 1;
  select * into v_client from public.clients where id = p_client_id;
  if not found then raise exception 'Please pick a client.'; end if;
  if p_issue_date is null or p_due_date is null then raise exception 'Please fill in the bill date and due date.'; end if;
  if p_due_date < p_issue_date then raise exception 'The due date can''t be before the bill date.'; end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'Add at least one line to the bill.';
  end if;
  if coalesce(p_discount, 0) < 0 then raise exception 'Discount can''t be negative.'; end if;

  if v_id is null then
    v_fy := private.financial_year(p_issue_date);
    -- One bill number at a time, so two people never get the same number.
    perform pg_advisory_xact_lock(hashtext('marktr_invoice_no_' || v_fy));
    select coalesce(max(seq), 0) + 1 into v_seq from public.invoices where financial_year = v_fy;
    insert into public.invoices (invoice_no, financial_year, seq, client_id, issue_date, due_date, created_by)
    values (v_settings.invoice_prefix || '/' || v_fy || '/' || lpad(v_seq::text, 3, '0'),
            v_fy, v_seq, p_client_id, p_issue_date, p_due_date, auth.uid())
    returning id into v_id;
  else
    if exists (select 1 from public.invoices where id = v_id and status = 'cancelled') then
      raise exception 'This bill is cancelled and can''t be changed.';
    end if;
    delete from public.invoice_items where invoice_id = v_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce(trim(v_item ->> 'description'), '') = '' then
      raise exception 'Every bill line needs a description.';
    end if;
    if coalesce((v_item ->> 'rate')::numeric, -1) < 0 then
      raise exception 'Please enter the amount for "%".', v_item ->> 'description';
    end if;
    v_pos := v_pos + 1;
    insert into public.invoice_items (invoice_id, position, description, sac, quantity, rate)
    values (v_id, v_pos, trim(v_item ->> 'description'),
            case when v_settings.gst_registered then nullif(trim(v_item ->> 'sac'), '') end,
            coalesce(nullif(v_item ->> 'quantity', '')::numeric, 1), (v_item ->> 'rate')::numeric);
  end loop;

  select coalesce(sum(amount), 0) into v_subtotal from public.invoice_items where invoice_id = v_id;
  if coalesce(p_discount, 0) > v_subtotal then raise exception 'Discount is bigger than the bill.'; end if;
  v_taxable := v_subtotal - coalesce(p_discount, 0);

  -- GST only if Marktr is registered. Same state -> CGST + SGST, otherwise IGST.
  if v_settings.gst_registered then
    v_tax_rate := v_settings.gst_rate;
    v_tax_type := case when v_client.state is not null and v_settings.state is not null
                            and lower(v_client.state) <> lower(v_settings.state)
                       then 'igst' else 'cgst_sgst' end;
    v_tax := round(v_taxable * v_tax_rate / 100, 2);
  end if;

  update public.invoices set
    client_id = p_client_id, issue_date = p_issue_date, due_date = p_due_date,
    bill_month = p_bill_month, subtotal = v_subtotal, discount = coalesce(p_discount, 0),
    tax_type = v_tax_type, tax_rate = v_tax_rate, tax_amount = v_tax,
    total = round(v_taxable + v_tax), -- whole rupees on the bill
    notes = nullif(trim(p_notes), ''), updated_at = now()
  where id = v_id;
  return v_id;
end $$;
revoke all on function public.save_invoice from public, anon;
grant execute on function public.save_invoice to authenticated;

-- Cancelling: Owner only. The number is kept (never reused), as accountants expect.
create or replace function private.guard_invoice_changes()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    if not private.is_owner() then raise exception 'Only the owner can cancel a bill.'; end if;
    new.cancelled_by := auth.uid();
    new.cancelled_at := now();
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' and not private.is_owner() then
    raise exception 'Only the owner can bring back a cancelled bill.';
  end if;
  if new.invoice_no <> old.invoice_no or new.seq <> old.seq or new.financial_year <> old.financial_year then
    raise exception 'Bill numbers can''t be changed.';
  end if;
  return new;
end $$;
create trigger guard_invoice_changes
  before update on public.invoices
  for each row execute function private.guard_invoice_changes();

-- No payments on cancelled bills.
create or replace function private.guard_payment()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.invoices where id = new.invoice_id and status = 'cancelled') then
    raise exception 'This bill is cancelled, so payments can''t be added to it.';
  end if;
  return new;
end $$;
create trigger guard_payment
  before insert or update on public.payments
  for each row execute function private.guard_payment();

-- ---------- Bill totals with paid / balance / state -----------------------
create view public.invoice_summary
with (security_invoker = true)   -- normal privacy rules apply
as
select
  i.*,
  c.business_name as client_name,
  c.contact_person, c.whatsapp, c.phone as client_phone,
  coalesce(p.paid, 0) as paid,
  greatest(i.total - coalesce(p.paid, 0), 0) as balance,
  case
    when i.status = 'cancelled' then 'cancelled'
    when coalesce(p.paid, 0) >= i.total and i.total > 0 then 'paid'
    when i.status = 'draft' then 'draft'
    when i.due_date < (now() at time zone 'Asia/Kolkata')::date then 'overdue'
    when coalesce(p.paid, 0) > 0 then 'part_paid'
    else 'unpaid'
  end as payment_state
from public.invoices i
join public.clients c on c.id = i.client_id
left join (select invoice_id, sum(amount) as paid from public.payments group by invoice_id) p
  on p.invoice_id = i.id;

revoke all on public.invoice_summary from anon, public;
grant select on public.invoice_summary to authenticated;

-- ---------- Privacy rules -------------------------------------------------
alter table public.invoices      enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments      enable row level security;
revoke all on public.invoices, public.invoice_items, public.payments, public.agency_settings from anon;

create policy "admins read bills" on public.invoices
  for select to authenticated using (private.is_admin());
create policy "admins update bills" on public.invoices
  for update to authenticated using (private.is_admin()) with check (private.is_admin());
-- (bills are created only through save_invoice; never deleted - cancel instead)

create policy "admins read bill lines" on public.invoice_items
  for select to authenticated using (private.is_admin());

create policy "admins read payments" on public.payments
  for select to authenticated using (private.is_admin());
create policy "admins record payments" on public.payments
  for insert to authenticated with check (private.is_admin() and recorded_by = auth.uid());
create policy "owner fixes payments" on public.payments
  for delete to authenticated using (private.is_owner());

-- ---------- Dashboard: shoots per client per month ------------------------
-- Remaining = package shoots + carried forward - shoots marked Shot (or later).
-- Carry forward follows each client's "missed shoots" setting.
-- Runs with the caller's own rights, so Staff get no rows.
create or replace function public.client_month_summary(p_month date)
returns table (
  client_id        uuid,
  client_name      text,
  package_name     text,
  missed_shoots    text,
  package_shoots   integer,
  carried_in       integer,
  done             integer,
  remaining        integer,
  booked_pending   integer,   -- pending shoots still to come this month
  overdue          integer,   -- pending shoots whose date has passed (this month)
  next_shoot       date,
  package_ends     date,
  payment_due      numeric
)
language plpgsql stable security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_month  date := date_trunc('month', p_month)::date;
  v_today  date := (now() at time zone 'Asia/Kolkata')::date;
  c        record;
  m        date;
  v_pkg    integer;
  v_done   integer;
  v_carry  integer;
  v_avail  integer;
begin
  for c in
    select cl.id, cl.business_name, cl.missed_shoots,
           (select min(start_date) from public.client_packages where client_id = cl.id) as first_start
    from public.clients cl
    where cl.is_active
    order by cl.business_name
  loop
    client_id := c.id;
    client_name := c.business_name;
    missed_shoots := c.missed_shoots;
    carried_in := 0;
    v_carry := 0;

    if c.first_start is not null then
      m := date_trunc('month', c.first_start)::date;
      while m <= v_month loop
        select p.shoots_per_month into v_pkg
        from public.client_packages cp join public.packages p on p.id = cp.package_id
        where cp.client_id = c.id and cp.start_date <= (m + interval '1 month - 1 day')::date
          and (cp.end_date is null or cp.end_date >= m)
        order by cp.start_date desc limit 1;
        v_pkg := coalesce(v_pkg, 0);

        select count(*) into v_done from public.shoots s
        where s.client_id = c.id and s.shoot_date >= m and s.shoot_date < (m + interval '1 month')::date
          and s.status in ('shot', 'editing', 'client_review', 'delivered');

        if v_pkg = 0 then v_carry := 0; end if;   -- no package this month: nothing carries
        v_avail := v_pkg + v_carry;
        if m = v_month then
          carried_in := v_carry;
          package_shoots := v_pkg;
          done := v_done;
          remaining := greatest(v_avail - v_done, 0);
        end if;
        v_carry := case when c.missed_shoots = 'carry_forward' then greatest(v_avail - v_done, 0) else 0 end;
        m := (m + interval '1 month')::date;
      end loop;
    else
      package_shoots := 0; done := 0; remaining := 0;
      select count(*)::int into done from public.shoots s
      where s.client_id = c.id and s.shoot_date >= v_month and s.shoot_date < (v_month + interval '1 month')::date
        and s.status in ('shot', 'editing', 'client_review', 'delivered');
    end if;

    select p.name, cp.end_date into package_name, package_ends
    from public.client_packages cp join public.packages p on p.id = cp.package_id
    where cp.client_id = c.id and cp.start_date <= (v_month + interval '1 month - 1 day')::date
      and (cp.end_date is null or cp.end_date >= v_month)
    order by cp.start_date desc limit 1;

    select count(*) filter (where s.shoot_date >= v_today),
           count(*) filter (where s.shoot_date < v_today)
      into booked_pending, overdue
    from public.shoots s
    where s.client_id = c.id and s.status = 'pending'
      and s.shoot_date >= v_month and s.shoot_date < (v_month + interval '1 month')::date;

    select min(s.shoot_date) into next_shoot from public.shoots s
    where s.client_id = c.id and s.status = 'pending' and s.shoot_date >= v_today;

    select coalesce(sum(balance), 0) into payment_due
    from public.invoice_summary where invoice_summary.client_id = c.id
      and payment_state in ('unpaid', 'part_paid', 'overdue');

    -- Only show clients with a package this month, shoots, or money due.
    if package_name is not null or done > 0 or booked_pending > 0 or overdue > 0 or payment_due > 0 then
      return next;
    end if;
    package_name := null; package_ends := null;
  end loop;
end $$;
revoke all on function public.client_month_summary from public, anon;
grant execute on function public.client_month_summary to authenticated;
