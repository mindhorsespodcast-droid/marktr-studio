# Decisions

One line per important choice, and why.

- **Separate repo from ClipVerse AI** - different product, different users; keeps code, keys and data apart.
- **Next.js 16 + Supabase + Vercel** - as requested; Supabase gives login, database and private file storage in one free tier.
- **Privacy enforced in the database (row level security)**, not only in screens - even if someone calls the API directly, Staff can't see clients, prices or other people's shoots.
- **Staff see shoots through a `my_shoots` view** - gives them client name, location, on-site contact, team and gear, but never GST, notes, packages or payments.
- **"Mark as Shot" is a single database function** - saves the report, expenses, status change, owner notification and editing task together; if one part fails, nothing is saved.
- **A shoot can only become "Shot" through that form** (needs a footage link), and **only the Owner can move it back to Pending** - both enforced by a database trigger.
- **Moving back to Pending keeps the old report as history** instead of deleting it.
- **Every status change is logged** (from, to, who, when).
- **Double booking is a warning, not a block** - sometimes two shoots really do share a light; the manager can "Book anyway".
- **Shoot date and times stored as plain India-time date + time** - no time-zone conversions to go wrong; everything shown is Asia/Kolkata.
- **Payment status is a separate field on each shoot** (In package / Unpaid / Advance paid / Paid). Full invoices and payments come in Phase 2.
- **No public sign-up.** The Owner creates logins from the Team page. The very first account becomes Owner. Any account not created by the Owner starts switched off (safety net if sign-up is ever turned on by mistake).
- **Bill photos in a private storage bucket**, each person uploads only into their own folder; photos are shrunk on the phone before upload to save mobile data.
- **Sample data is marked `is_sample` and prefixed "SAMPLE"** so one script removes it all.
- **Notifications are in-app only for now** (free). WhatsApp/email messages cost money and need approval first.
- **Overtime will be entered by hand and approved by the Owner** (Phase 3), as agreed.
- **GST default 18%: CGST + SGST for same-state clients, IGST for other states** (Phase 2 bills) - that's why clients have a State field.
- **Pages always show live data** (Next.js page caching off) - right for an internal tool where statuses change all day.
- **Vercel Hobby plan is non-commercial**; Pro (~$20/month) will be needed before real use. Decide before going live.
