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
- **GST default 18%: CGST + SGST for same-state clients, IGST for other states** (Phase 2 bills) - that's why clients have a State field.
- **Pages always show live data** (Next.js page caching off) - right for an internal tool where statuses change all day.
- **Vercel Hobby plan is non-commercial**; Pro (~$20/month) will be needed before real use. Decide before going live.
- **Not GST-registered (Phase 2):** bills show no GST and say so. A "GST registered" switch in Settings turns on CGST+SGST / IGST (by client state) and SAC codes if that changes.
- **Bill numbers `MKT/2026-27/001`**, restarting each April (Indian financial year). Given out by the database one at a time so two people never get the same number. Never changed or reused; cancelled bills keep their number.
- **Managers can create and edit bills and record payments.** Only the Owner can cancel a bill, delete a payment entered by mistake, or change agency/bank/UPI settings.
- **Bill totals are calculated in the database**, not the browser, and rounded to whole rupees.
- **"Paid / Part paid / Overdue" is worked out from payments and due date**, never typed in, so it can't go out of date.
- **Bills are printed from the browser ("Save as PDF")** instead of a paid PDF service. Includes a UPI QR code for the balance (free `qrcode` library).
- **WhatsApp reminder = a wa.me link** with the message pre-typed. Free, needs no WhatsApp Business API; someone presses Send.
- **Carry forward is calculated month by month from the package start**, using the package active in each month; it stops if the client has no package that month. Extra shoots beyond the package don't eat into next month.
- **A shoot counts as "done" once it is Shot or later** (Editing, Client Review, Delivered). Cancelled shoots don't count.

## Phase 3: staff, leave and salary
- **Salary has 3 sources: fixed salary, client pay (a monthly amount per client handled) and per-shoot pay.** Any can be ₹0, so it fits fixed-salary, per-client and mixed people.
- **Client pay is the full monthly amount if the person handled the client at any point that month**, and only if the client had a package that month. If the amount changed mid-month, the newest amount is used (never paid twice). Odd cases are handled with an adjustment + reason on the slip.
- **Leave only, no daily attendance.** Everyone counts as present unless on approved leave. Leave days beyond the person's paid allowance are cut from **fixed salary only** (fixed ÷ days in the month × days). Every calendar day in a leave range counts; half day = 0.5.
- **Only the Owner approves** leave, per-shoot pay, overtime and expenses. Managers see leave dates (for planning) but no pay.
- **Per-shoot pay and overtime are created automatically when a shoot is marked Shot** (overtime = actual hours beyond the person's normal shoot hours × their rate). They wait for approval. Moving the shoot back to Pending removes them if they're not on a slip yet.
- **Shoot expenses staff paid themselves are paid back on their slip** after approval; client cash collected at shoots stays off salary.
- **Drafts are calculated live; finalising freezes a copy** (lines, totals, bank details). Approved items that missed a slip roll onto the next one. A slip can be reopened until it's marked paid; a paid slip can be marked unpaid first.
- **Advances are cut a set amount per month** (or all at once), and the owner can change the cut when finalising. Payable can never go below ₹0.
- **Salary slip numbers `MKT/SAL/2026-27/001`**, by financial year, using the same bill prefix from Settings.
- **All salary maths lives in the database** (`salary_calc`), so the screen, the slip and the tests always agree.
- **Staff print their own slips from My pay**; the letterhead (name/address) is read with the server key because staff can't read Settings.
- **Edits left are counted by type** (reels, videos/ads, photos, posts/designs) from the package, and "delivered" is typed in when a task is approved as Done. Counted in the month it was approved; carry forward/expire follows the client's shoot setting.
- **Only Owner/Manager approve tasks as Done**; staff move their own tasks to In progress / In review. Reopening a Done task clears what was delivered.
- **The shoot follows its tasks automatically** (asked for by the owner): edit started → Editing; every task for the shoot Done → Delivered. Reopening a task doesn't move the shoot back. A manual "Mark shoot as Delivered" button remains for early delivery.
- **Staff see the whole ideas bank** but only tag clients they shoot for; their ideas always start as New.
- **Reminders and the 9 am summary use pg_cron** (free, inside Supabase) and land in the existing notifications bell. No email/WhatsApp yet, so no extra cost.
