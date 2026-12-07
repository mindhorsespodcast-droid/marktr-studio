# Marktr Studio

Marktr's internal tool for clients, shoots, payments and salaries. *The Future of Marketing.*

## What works now (Phase 1)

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
- **Phase 2:** dashboard (cards, client table with remaining shoots and carry forward, alerts), payments, invoices and the bill generator (GST), WhatsApp reminder link.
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

### 3. Switch off public sign-up
**Authentication → Sign In / Providers → Email**: turn **"Allow new users to sign up"** OFF. (Only you add people, from the Team page.)

### 4. Create YOUR owner login first
**Authentication → Users → Add user → Create new user**: your email + a strong password, tick **Auto Confirm User**.
The very first account becomes the **Owner** automatically.

### 5. (Optional) Add the sample data to try things out
SQL Editor → New query → paste all of `supabase/sample_data.sql` → **Run**.
It adds 3 clients, 3 packages, 5 pieces of equipment, 7 shoots and 4 sample logins (password for all: `Marktr@Sample1`):

| Login | Role |
|---|---|
| owner.sample@marktr.test | Owner |
| manager.sample@marktr.test | Manager |
| ravi.sample@marktr.test | Staff |
| neha.sample@marktr.test | Staff |

Everything sample is named **"SAMPLE …"**. When you're done testing, run `supabase/remove_sample_data.sql` the same way and it all disappears (your real data stays).
⚠️ Remove the sample data before the team starts using the app for real: the sample logins have a known password.

### 6. Connect the app to Supabase
1. In the project folder, copy `.env.example` to a new file called `.env.local`.
2. Fill in the 3 values (Supabase → **Project Settings**):
   - `NEXT_PUBLIC_SUPABASE_URL`: **Data API → Project URL**
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: **API Keys → Publishable key**
   - `SUPABASE_SECRET_KEY`: **API Keys → Secret keys** (click the eye, copy). **Never share this one.**

### 7. Run it
In a terminal, inside the project folder:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 and log in.

### 8. Put it online (Vercel)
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

This logs in as Owner, Manager and both Staff and checks 39 rules directly against the database (e.g. staff can't see clients, can't mark someone else's shoot, manager can't move a shoot back to Pending).

```bash
npm run build && npm run start
```

```bash
npm run test:screens
```

This clicks through the real app as each role on phone and desktop sizes (41 checks) and saves screenshots in `screenshots/`. It changes sample data, so run `npm run db:reset` before running `test:roles` again.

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
