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
