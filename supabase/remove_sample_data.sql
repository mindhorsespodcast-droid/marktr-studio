-- Removes EVERYTHING marked as sample data, including the 4 sample logins.
-- Your own real data is not touched.

delete from public.notifications where user_id in (select id from public.profiles where is_sample);
delete from public.tasks where is_sample or shoot_id in (select id from public.shoots where is_sample);
delete from public.shoot_expenses where is_sample or shoot_id in (select id from public.shoots where is_sample);
delete from public.shoots where is_sample;                 -- also removes their staff/equipment/reports/log
delete from public.client_packages where is_sample;
delete from public.clients where is_sample;
delete from public.packages where is_sample;
delete from public.equipment where is_sample;
delete from auth.users where id in (select id from public.profiles where is_sample);  -- removes sample profiles too
