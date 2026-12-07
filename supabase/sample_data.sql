-- =====================================================================
-- SAMPLE DATA - for trying the app. Everything here is marked is_sample
-- and every name starts with "SAMPLE". Remove it all with
-- supabase/remove_sample_data.sql before you start using the app for real.
--
-- Sample logins (password for all: Marktr@Sample1)
--   owner.sample@marktr.test    - Owner
--   manager.sample@marktr.test  - Manager
--   ravi.sample@marktr.test     - Staff (shooter)
--   neha.sample@marktr.test     - Staff (shooter / editor)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  u record;
  v_id uuid;
begin
  for u in select * from (values
    ('owner.sample@marktr.test',   'SAMPLE Owner',   'owner'),
    ('manager.sample@marktr.test', 'SAMPLE Manager', 'manager'),
    ('ravi.sample@marktr.test',    'SAMPLE Ravi',    'staff'),
    ('neha.sample@marktr.test',    'SAMPLE Neha',    'staff')
  ) as t(email, full_name, role)
  loop
    if exists (select 1 from auth.users where email = u.email) then continue; end if;
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('Marktr@Sample1', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"],"invited":true}',
      jsonb_build_object('full_name', u.full_name, 'role', u.role, 'is_sample', true),
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
    -- The very first account becomes Owner automatically; make sure the sample
    -- roles are right whichever order things happened in.
    update public.profiles set role = u.role::public.app_role, full_name = u.full_name, is_sample = true, is_active = true
    where id = v_id;
  end loop;
end $$;

-- Packages
insert into public.packages (name, price, shoots_per_month, deliverables, revisions, is_sample) values
  ('SAMPLE Starter',  25000, 2, '4 reels, 10 edited photos', 2, true),
  ('SAMPLE Growth',   45000, 4, '8 reels, 20 edited photos, 1 ad creative', 3, true),
  ('SAMPLE Premium',  80000, 8, '16 reels, 40 photos, 2 ad videos', 4, true);

-- Clients
insert into public.clients (business_name, contact_person, phone, whatsapp, email, address, city, state, gst_number, notes, missed_shoots, is_sample) values
  ('SAMPLE Chai Point Cafe',   'Arjun Mehta',  '9876500001', '9876500001', 'arjun@sample.test',  'Shop 4, Linking Road', 'Mumbai', 'Maharashtra', '27ABCDE1234F1Z5', 'Prefers morning shoots. Owner approves reels on WhatsApp.', 'carry_forward', true),
  ('SAMPLE Glow Skin Clinic',  'Dr. Priya Rao','9876500002', '9876500002', 'priya@sample.test',  '2nd floor, MG Road',   'Pune',   'Maharashtra', '27PQRSX5678K1Z2', 'No patient faces on camera.', 'expire', true),
  ('SAMPLE FitZone Gym',       'Karan Singh',  '9876500003', '9876500003', null,                 'Sector 18',            'Noida',  'Uttar Pradesh', null, 'Shoot before 7 am or after 9 pm only.', 'carry_forward', true);

insert into public.client_packages (client_id, package_id, start_date, is_sample)
select c.id, p.id, date_trunc('month', current_date - interval '2 month')::date, true
from public.clients c join public.packages p on
  (c.business_name, p.name) in (('SAMPLE Chai Point Cafe', 'SAMPLE Growth'),
                                ('SAMPLE Glow Skin Clinic', 'SAMPLE Starter'),
                                ('SAMPLE FitZone Gym', 'SAMPLE Premium'));

-- Equipment
insert into public.equipment (name, category, serial_no, is_sample) values
  ('SAMPLE Sony A7 IV',        'Camera', 'A7IV-001', true),
  ('SAMPLE Sony FX30',         'Camera', 'FX30-002', true),
  ('SAMPLE Godox SL60 light',  'Light',  'SL60-01',  true),
  ('SAMPLE Rode Wireless Go',  'Audio',  'RWG-01',   true),
  ('SAMPLE DJI RS3 gimbal',    'Gimbal', 'RS3-01',   true);

-- Shoots this month and next (dates are relative to today, India time)
do $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  ravi uuid := (select id from public.profiles where email = 'ravi.sample@marktr.test');
  neha uuid := (select id from public.profiles where email = 'neha.sample@marktr.test');
  chai uuid := (select id from public.clients where business_name = 'SAMPLE Chai Point Cafe');
  glow uuid := (select id from public.clients where business_name = 'SAMPLE Glow Skin Clinic');
  gym  uuid := (select id from public.clients where business_name = 'SAMPLE FitZone Gym');
  a7   uuid := (select id from public.equipment where name = 'SAMPLE Sony A7 IV');
  fx   uuid := (select id from public.equipment where name = 'SAMPLE Sony FX30');
  light uuid := (select id from public.equipment where name = 'SAMPLE Godox SL60 light');
  s uuid;
begin
  -- Today: Ravi at the cafe (pending - try "Mark as Shot" as Ravi)
  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, brief, onsite_contact, is_sample)
  values (chai, today, '10:00', '13:00', 'Shop 4, Linking Road, Mumbai', 'SAMPLE Winter menu reels',
          '3 reels: new masala chai, cookies, cafe ambience. Get slow-mo pour shots.', 'Arjun - 9876500001', true)
  returning id into s;
  insert into public.shoot_staff values (s, ravi);
  insert into public.shoot_equipment values (s, a7), (s, light);

  -- Today, overlapping: Neha at the gym with the same light -> double-booking warning example
  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, brief, onsite_contact, is_sample)
  values (gym, today, '12:00', '14:00', 'Sector 18, Noida', 'SAMPLE Trainer intro videos',
          'Intro videos for 3 trainers, 30 sec each.', 'Karan - 9876500003', true)
  returning id into s;
  insert into public.shoot_staff values (s, neha);
  insert into public.shoot_equipment values (s, fx), (s, light);

  -- Overdue: past date, still pending
  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, onsite_contact, is_sample)
  values (glow, today - 3, '15:00', '17:00', 'MG Road, Pune', 'SAMPLE Clinic walkthrough', 'Dr. Priya - 9876500002', true)
  returning id into s;
  insert into public.shoot_staff values (s, neha);

  -- Upcoming
  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, is_sample)
  values (chai, today + 5, '09:00', '11:00', 'Shop 4, Linking Road, Mumbai', 'SAMPLE Barista story', true)
  returning id into s;
  insert into public.shoot_staff values (s, ravi), (s, neha);
  insert into public.shoot_equipment values (s, a7);

  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, is_sample)
  values (gym, today + 9, '06:00', '08:00', 'Sector 18, Noida', 'SAMPLE Morning batch energy', true)
  returning id into s;
  insert into public.shoot_staff values (s, ravi);

  -- Cancelled one
  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, status, is_sample)
  values (glow, today + 2, '11:00', '12:00', 'MG Road, Pune', 'SAMPLE Before/after (client cancelled)', 'cancelled', true);
end $$;

-- One already-delivered shoot from last week, with a report (so the history screens have data)
do $$
declare
  ravi uuid := (select id from public.profiles where email = 'ravi.sample@marktr.test');
  chai uuid := (select id from public.clients where business_name = 'SAMPLE Chai Point Cafe');
  s uuid;
begin
  insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, payment_status, is_sample)
  values (chai, (now() at time zone 'Asia/Kolkata')::date - 7, '10:00', '12:00', 'Shop 4, Linking Road, Mumbai',
          'SAMPLE Festive offer reel', 'included_in_package', true)
  returning id into s;
  insert into public.shoot_staff values (s, ravi);
  insert into public.shoot_reports (shoot_id, footage_link, actual_start, actual_end, what_was_shot, cash_collected, marked_by, is_sample)
  values (s, 'https://drive.google.com/sample-footage', '10:05', '12:20', '2 reels + 15 photos', 0, ravi, true);
  update public.shoots set status = 'shot' where id = s;
  update public.shoots set status = 'editing' where id = s;
  update public.shoots set status = 'delivered' where id = s;
end $$;

-- ---------- Phase 2 sample: past months, bills and payments ----------
update public.agency_settings set
  address = 'SAMPLE address - change me in Settings', city = 'Mumbai', state = 'Maharashtra',
  phone = '90000 00000', email = 'hello@marktr.sample', upi_id = 'marktr@sampleupi',
  bank_name = 'SAMPLE Bank', account_name = 'Marktr', account_number = '000000000000', ifsc = 'SMPL0000001'
where id = 1 and address is null;

-- Past shoots that were done (so carry forward has real numbers):
--   Chai Point (Growth, 4/month, carry forward): 2 months ago 4 done, last month 3 done -> 1 carried into this month
--   Glow Skin  (Starter, 2/month, expire):        last month 1 done -> the missed one expires
--   FitZone    (Premium, 8/month, carry forward): 2 months ago 8 done, last month 6 done -> 2 carried
do $$
declare
  ravi uuid := (select id from public.profiles where email = 'ravi.sample@marktr.test');
  this_month date := date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date;
  r record;
  i int;
  s uuid;
begin
  for r in select * from (values
    ('SAMPLE Chai Point Cafe', 2, 4), ('SAMPLE Chai Point Cafe', 1, 3),
    ('SAMPLE Glow Skin Clinic', 1, 1),
    ('SAMPLE FitZone Gym', 2, 8), ('SAMPLE FitZone Gym', 1, 6)
  ) as t(client, months_ago, n)
  loop
    for i in 1..r.n loop
      insert into public.shoots (client_id, shoot_date, start_time, end_time, location, title, status, is_sample)
      values ((select id from public.clients where business_name = r.client),
              (this_month - (r.months_ago || ' month')::interval)::date + (i * 3), '10:00', '12:00',
              'SAMPLE location', 'SAMPLE past shoot ' || i, 'pending', true)
      returning id into s;
      insert into public.shoot_staff values (s, ravi);
      insert into public.shoot_reports (shoot_id, footage_link, actual_start, actual_end, what_was_shot, marked_by, is_sample)
      values (s, 'https://drive.google.com/sample', '10:00', '12:00', 'SAMPLE reels', ravi, true);
      update public.shoots set status = 'shot' where id = s;
      update public.shoots set status = 'delivered' where id = s;
    end loop;
  end loop;
end $$;

-- Bills (created as the sample owner so numbering and totals use the real logic)
do $$
declare
  owner_id uuid := (select id from public.profiles where email = 'owner.sample@marktr.test');
  today date := (now() at time zone 'Asia/Kolkata')::date;
  this_month date := date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date;
  last_month date := (date_trunc('month', (now() at time zone 'Asia/Kolkata')::date) - interval '1 month')::date;
  chai uuid := (select id from public.clients where business_name = 'SAMPLE Chai Point Cafe');
  glow uuid := (select id from public.clients where business_name = 'SAMPLE Glow Skin Clinic');
  gym  uuid := (select id from public.clients where business_name = 'SAMPLE FitZone Gym');
  inv uuid;
begin
  -- act as the sample owner inside this block
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);

  -- Chai, last month: fully paid
  inv := public.save_invoice(null, chai, last_month, last_month + 7,
    '[{"description":"SAMPLE Growth package - monthly retainer","quantity":1,"rate":45000}]', 0, null, last_month);
  update public.invoices set status = 'sent', is_sample = true where id = inv;
  insert into public.payments (invoice_id, amount, paid_on, mode, reference, recorded_by, is_sample)
  values (inv, 45000, last_month + 5, 'upi', 'SAMPLE UPI 4521', owner_id, true);

  -- Chai, this month: advance paid, balance not yet due
  inv := public.save_invoice(null, chai, this_month, greatest(today + 5, this_month + 7),
    '[{"description":"SAMPLE Growth package - monthly retainer","quantity":1,"rate":45000},{"description":"SAMPLE Extra reel edit","quantity":2,"rate":2500}]',
    0, 'Advance received on booking.', this_month);
  update public.invoices set status = 'sent', is_sample = true where id = inv;
  insert into public.payments (invoice_id, amount, paid_on, mode, reference, is_advance, recorded_by, is_sample)
  values (inv, 20000, this_month, 'bank_transfer', 'SAMPLE NEFT 8890', true, owner_id, true);

  -- Glow, last month: unpaid and overdue
  inv := public.save_invoice(null, glow, last_month, last_month + 7,
    '[{"description":"SAMPLE Starter package - monthly retainer","quantity":1,"rate":25000}]', 2000, 'Loyalty discount', last_month);
  update public.invoices set status = 'sent', is_sample = true where id = inv;

  -- Gym, this month: draft
  inv := public.save_invoice(null, gym, today, today + 7,
    '[{"description":"SAMPLE Premium package - monthly retainer","quantity":1,"rate":80000}]', 0, null, this_month);
  update public.invoices set is_sample = true where id = inv;

  perform set_config('request.jwt.claims', '', true);
end $$;

-- ---------- Phase 3 sample: pay details, client pay, leave, advances, slips ----------
--   Ravi:    fixed ₹15,000 + ₹500 per shoot + ₹200/h overtime, 1 paid leave a month,
--            handles Chai Point (₹3,000/month). Advance ₹6,000 cut ₹2,000 a month.
--   Neha:    no fixed salary - paid per client: Glow Skin ₹2,500 + FitZone ₹4,000,
--            overtime ₹250/h. Bonus this month.
--   Manager: fixed ₹30,000.
-- Last month's slips for Ravi and the Manager are already finalised (Ravi's is paid).
do $$
declare
  owner_id uuid := (select id from public.profiles where email = 'owner.sample@marktr.test');
  mgr  uuid := (select id from public.profiles where email = 'manager.sample@marktr.test');
  ravi uuid := (select id from public.profiles where email = 'ravi.sample@marktr.test');
  neha uuid := (select id from public.profiles where email = 'neha.sample@marktr.test');
  chai uuid := (select id from public.clients where business_name = 'SAMPLE Chai Point Cafe');
  glow uuid := (select id from public.clients where business_name = 'SAMPLE Glow Skin Clinic');
  gym  uuid := (select id from public.clients where business_name = 'SAMPLE FitZone Gym');
  today date := (now() at time zone 'Asia/Kolkata')::date;
  this_month date := date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date;
  last_month date := (date_trunc('month', (now() at time zone 'Asia/Kolkata')::date) - interval '1 month')::date;
  two_months_ago date := (date_trunc('month', (now() at time zone 'Asia/Kolkata')::date) - interval '2 month')::date;
  slip uuid;
  s uuid;
begin
  insert into public.staff_pay (staff_id, fixed_salary, per_shoot_rate, overtime_rate, normal_shoot_hours,
    paid_leaves_per_month, joining_date, pay_upi, notes, is_sample) values
    (ravi, 15000, 500, 200, 8, 1, two_months_ago - 30, 'ravi@sampleupi', 'SAMPLE pay details', true),
    (neha, 0, 0, 250, 8, 1, two_months_ago, 'neha@sampleupi', 'SAMPLE pay details', true),
    (mgr, 30000, 0, 0, 8, 1, two_months_ago - 90, null, 'SAMPLE pay details', true);
  update public.staff_pay set bank_name = 'SAMPLE Bank', account_number = '111122223333', ifsc = 'SMPL0000001'
  where staff_id = mgr;

  insert into public.client_handlers (staff_id, client_id, monthly_amount, start_date, notes, is_sample) values
    (ravi, chai, 3000, two_months_ago, 'SAMPLE shooter for Chai Point', true),
    (neha, glow, 2500, two_months_ago, 'SAMPLE shooter + editor', true),
    (neha, gym,  4000, two_months_ago, 'SAMPLE shooter + editor', true);

  -- Per-shoot pay for Ravi's past shoots: last month's approved, this month's waiting.
  insert into public.shoot_pay (shoot_id, staff_id, amount, status, decided_by, decided_at, is_sample)
  select sh.id, ravi, 500,
         case when sh.shoot_date < this_month then 'approved' else 'waiting' end::public.approval_status,
         case when sh.shoot_date < this_month then owner_id end,
         case when sh.shoot_date < this_month then now() end, true
  from public.shoots sh join public.shoot_staff ss on ss.shoot_id = sh.id
  where ss.staff_id = ravi and sh.is_sample and sh.status not in ('pending', 'cancelled')
    and sh.shoot_date >= last_month;

  -- Overtime: Ravi's approved one last month, a waiting claim this month; Neha approved this month.
  insert into public.overtime (staff_id, work_date, hours, amount, reason, source, status, created_by, decided_by, decided_at, is_sample) values
    (ravi, last_month + 9, 2, 400, 'SAMPLE Stayed back to reshoot product photos', 'claim', 'approved', ravi, owner_id, now(), true),
    (ravi, greatest(today - 7, this_month), 1.5, 300, 'SAMPLE Festive reel ran late', 'claim', 'waiting', ravi, null, null, true),
    (neha, this_month, 1, 250, 'SAMPLE Late edit for gym launch', 'claim', 'approved', neha, owner_id, now(), true);

  -- Leave: Ravi took 2 days last month (1 paid, 1 unpaid). Neha has asked for leave
  -- on the day of the "Barista story" shoot (shows the booking warning). Ravi asked for a half day.
  insert into public.leaves (staff_id, from_date, to_date, half_day, reason, status, requested_by, decided_by, decided_at, is_sample) values
    (ravi, last_month + 14, last_month + 15, false, 'SAMPLE Family function', 'approved', ravi, owner_id, now(), true),
    (neha, today + 5, today + 6, false, 'SAMPLE Sister''s wedding', 'requested', neha, null, null, true),
    (ravi, today + 12, today + 12, true, 'SAMPLE Doctor appointment', 'requested', ravi, null, null, true);

  -- Advance and bonus
  insert into public.advances (staff_id, amount, given_on, monthly_cut, mode, note, is_sample) values
    (ravi, 6000, last_month + 3, 2000, 'upi', 'SAMPLE Advance for bike repair', true);
  insert into public.bonuses (staff_id, month, amount, reason, is_sample) values
    (neha, this_month, 2000, 'SAMPLE Gym launch reels went viral', true);

  -- An expense Ravi paid himself at last week's shoot, waiting for approval
  select sh.id into s from public.shoots sh where sh.is_sample and sh.title = 'SAMPLE Festive offer reel';
  insert into public.shoot_expenses (shoot_id, description, amount, added_by, is_sample)
  values (s, 'SAMPLE Auto fare + props', 350, ravi, true);

  -- Finalise last month as the sample owner (uses the real calculation)
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  slip := public.finalise_salary(ravi, last_month);
  perform public.set_salary_paid(slip, true, this_month + 1, 'upi', 'SAMPLE UPI 7781');
  perform public.finalise_salary(mgr, last_month);
  perform set_config('request.jwt.claims', '', true);
end $$;
