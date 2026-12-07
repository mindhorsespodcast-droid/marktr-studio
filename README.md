# Marktr Studio

Marktr's internal tool for clients, shoots, payments and salaries. *The Future of Marketing.*

## What works now (Phases 1 and 2)

### Phase 2: dashboard, bills and payments
| Screen | Who | What it does |
|---|---|---|
| **Dashboard** (home) | Owner, Manager | Cards: shoots this month, completed, remaining, overdue, payments pending. Client table: in package, done, remaining (with carry forward), next shoot, payment due. Alerts: overdue shoots and bills, remaining shoots not booked, month ending in 7 days, package used up or ending soon. Arrows to look at other months. |
| **Bills & payments** | Owner, Manager | All bills with Money due / Overdue / Drafts / Paid filters and totals. |
| **Create bill** (bill generator) | Owner, Manager | Pick client, "Add package" fills the monthly fee, add any extra lines, discount, note. Live total in rupees and in words. Automatic numbers like MKT/2026-27/001 (restart every April). No GST while Marktr is not GST-registered. |
| **Bill page** | Owner, Manager | Lines, total, received, balance. Record payments (UPI, cash, bank, cheque; advance tick). **Send WhatsApp reminder** opens WhatsApp with the message typed. Owner only: cancel bill, delete a wrong payment. |
| **Print / PDF** | Owner, Manager | Clean white A4 bill with your logo, bank details and a **UPI QR code** for the balance. Print or "Save as PDF". |
| **Settings** | Owner only | Business details, GST switch, bank and UPI, bill number prefix, pay-within days. |

### Phase 1: shoots and clients

| Screen | Who | What it does |
|---|---|---|
| **Login** | Everyone | Email + password. No public sign-up: the Owner adds people. |
| **Shoot calendar** | Owner, Manager | Month view (list view on phones). Filter by person. Click a date to book. |
| **All shoots** | Owner, Manager | Upcoming / Overdue / Past, filter by status. |
| **Book / edit shoot** | Owner, Manager | Client, date, time, location, brief, team, equipment, payment status. **Warns about double booking** of people or equipment. |
| **Shoot page** | Everyone (staff: own only) | Details, status buttons (Shot → Editing → Client Review → Delivered, or Cancel), payment status, shoot report, expenses with bill photos, editing tasks, full history. |
| **Mark as Shot** | Assigned staff (and Owner/Manager) | Footage link (required), actual start/end, what was shot, issues, cash collected, content ideas, expenses with bill photo. Saves who marked it and when, **notifies the Owner** and **creates an editing task**. |
| **My shoots** | Staff (and anyone assigned) | Phone-first: today, needs marking, coming up, recently done. |
| **Clients** | Owner, Manager | Contact, business, GST number, state, notes, "missed shoots carry forward / expire" setting, package and package history, shoot history. |
| **Packages** | Owner, Manager | Price, shoots per month, deliverables, revisions. |
| **Equipment** | Owner, Manager | Cameras, lights etc. Used for the double-booking check. |
| **Team** | Owner only | Add a person (Manager or Staff), change role, reset password, switch a login off. |
| **Notifications** | Everyone | Your own updates (e.g. "Ravi marked Chai Point Cafe as Shot"). |

**Privacy rules live in the database itself**, not just in the screens:
- **Owner:** everything.
- **Manager:** clients, packages, calendar, shoots, payment status. Can't change roles, can't move a shoot back to Pending, and won't see salaries (Phase 3).
- **Staff:** only shoots they're assigned to (client name, location, contact, team, gear). They can't see client GST numbers, notes, packages, prices or anyone else's shoots.

## Coming next
- **Phase 3:** staff, attendance, leave, salary, approvals, printable salary slips.
- **Phase 4:** tasks board, ideas, reminders.

---

## Set it up (about 20 minutes, free)

You need: a free [Supabase](https://supabase.com) account, and [Node.js](https://nodejs.org) 20 or newer (the "LTS" download) on your computer.

### 1. Create the Supabase project
1. Go to supabase.com → **New project**. Name: `marktr-studio`. Region: **South Asia (Mumbai)**. Save the database password somewhere safe.
2. Wait until it says the project is ready.

### 2. Create the database tables
1. In Supabase open **SQL Editor → New query**.
2. Open the file `supabase/migrations/20261207000001_phase1.sql` from this project, copy **all** of it, paste it in, click **Run**. You should see "Success. No rows returned".

Then do the same with `supabase/migrations/20261208000001_phase2.sql` (bills, payments, dashboard). **Always run the migration files in order, oldest first.**

### 3. Switch off public sign-up
**Authentication → Sign In / Providers → Email**: turn **"Allow new users to sign up"** OFF. (Only you add people, from the Team page.)

### 4. Create YOUR owner login first
**Authentication → Users → Add user → Create new user**: your email + a strong password, tick **Auto Confirm User**.
The very first account becomes the **Owner** automatically.

### 5. (Optional) Add the sample data to try things out
SQL Editor → New query → paste all of `supabase/sample_data.sql` → **Run**.
It adds 3 clients, 3 packages, 5 pieces of equipment, shoots for the last 3 months, 4 sample bills with payments, and 4 sample logins (password for all: `Marktr@Sample1`):

| Login | Role |
|---|---|
| owner.sample@marktr.test | Owner |
| manager.sample@marktr.test | Manager |
| ravi.sample@marktr.test | Staff |
| neha.sample@marktr.test | Staff |

Already ran the Phase 1 sample data? Run `supabase/remove_sample_data.sql` first, then `sample_data.sql` again, so nothing is doubled.
Everything sample is named **"SAMPLE …"**. When you're done testing, run `supabase/remove_sample_data.sql` the same way and it all disappears (your real data stays).
⚠️ Remove the sample data before the team starts using the app for real: the sample logins have a known password.

### 6. Connect the app to Supabase
1. In the project folder, copy `.env.example` to a new file called `.env.local`.
2. Fill in the 3 values (Supabase → **Project Settings**):
   - `NEXT_PUBLIC_SUPABASE_URL`: **Data API → Project URL**
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: **API Keys → Publishable key**
   - `SUPABASE_SECRET_KEY`: **API Keys → Secret keys** (click the eye, copy). **Never share this one.**

### 7. Fill in Settings
Log in as yourself → **Settings**: your address, phone, UPI ID and bank details. These print on every bill.

### 8. Run it
In a terminal, inside the project folder:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 and log in.

### 9. Put it online (Vercel)
1. On vercel.com → **Add New → Project** → import the `marktr-studio` GitHub repo.
2. Add the same 3 values from `.env.local` under **Environment Variables**.
3. Click **Deploy**. You'll get a link like `marktr-studio.vercel.app`.
4. In Supabase → **Authentication → URL Configuration**, set **Site URL** to that link.

Cost note: Vercel's free "Hobby" plan is meant for non-commercial use. For the agency's real use, Vercel Pro is about $20/month. Supabase free tier is enough to start.

---

## Testing every role (for developers / Claude)

Requires Docker. This runs a private copy of Supabase on your computer with the sample data:

```bash
npm run db:start
```

```bash
npm run db:reset
```

Put the local URL and keys that `npx supabase status` prints into `.env.local`, then:

```bash
npm run test:roles
```

This logs in as Owner, Manager and both Staff and checks 57 rules directly against the database (e.g. staff can't see clients or money, can't mark someone else's shoot; managers can create bills but can't cancel them, delete payments or change bank details; carry-forward numbers are right).

```bash
npm run build && npm run start
```

```bash
npm run test:screens
```

This clicks through the real app as each role on phone and desktop sizes (60 checks) and saves screenshots in `screenshots/`. It changes sample data, so run `npm run db:reset` before running `test:roles` again.

## What's where

| Folder / file | What it is |
|---|---|
| `app/login` | Login page |
| `app/(app)/…` | All screens after login (calendar, shoots, clients, packages, equipment, team, notifications) |
| `components/` | Shared look: buttons, status badges, logo, menu |
| `lib/` | Login check, India date/rupee formatting, status names and colours |
| `supabase/migrations/` | The database: tables, privacy rules, Mark as Shot logic |
| `supabase/sample_data.sql` / `remove_sample_data.sql` | Add / remove the sample data |
| `scripts/` | The two automatic test scripts |
| `reference/` | Your logo and website screenshot (style reference) |
| `DECISIONS.md` | Why things were built the way they are |
