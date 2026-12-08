-- Removes EVERYTHING marked as sample data, including the 4 sample logins.
-- Your own real data is not touched.

delete from public.notifications where user_id in (select id from public.profiles where is_sample);
-- Phase 4: ideas and reminders
delete from public.ideas where is_sample;
delete from public.reminders where is_sample or created_by in (select id from public.profiles where is_sample) or for_user in (select id from public.profiles where is_sample);
-- Phase 3: salary slips first (this unlinks their items), then the pay records
delete from public.salary_slips where is_sample or staff_id in (select id from public.profiles where is_sample);
delete from public.shoot_pay where is_sample or shoot_id in (select id from public.shoots where is_sample);
delete from public.overtime where is_sample;
delete from public.leaves where is_sample;
delete from public.advances where is_sample;
delete from public.bonuses where is_sample;
delete from public.client_handlers where is_sample or client_id in (select id from public.clients where is_sample);
delete from public.staff_pay where is_sample;
delete from public.tasks where is_sample or shoot_id in (select id from public.shoots where is_sample)
  or editor_id in (select id from public.profiles where is_sample) or client_id in (select id from public.clients where is_sample);
delete from public.shoot_expenses where is_sample or shoot_id in (select id from public.shoots where is_sample);
delete from public.payments where is_sample or invoice_id in (select id from public.invoices where is_sample);
delete from public.invoices where is_sample;                -- also removes their bill lines
delete from public.shoots where is_sample;                 -- also removes their staff/equipment/reports/log
delete from public.client_packages where is_sample;
delete from public.clients where is_sample;
delete from public.packages where is_sample;
delete from public.equipment where is_sample;
delete from auth.users where id in (select id from public.profiles where is_sample);  -- removes sample profiles too

-- Settings: clear the SAMPLE address etc. only if they still hold sample values
update public.agency_settings set address = null, phone = null, email = null, upi_id = null,
  bank_name = null, account_name = null, account_number = null, ifsc = null
where address like 'SAMPLE%';
