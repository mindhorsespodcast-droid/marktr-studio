# Marktr Studio - notes for Claude Code

Internal tool for the Marktr marketing agency: clients, staff, shoots, payments, salaries.
Owner is a marketer, not a developer: explain in plain English, show a plan and wait for OK
before each phase, ask before anything that costs money.

- Brand: dark monochrome (#050505 bg, #111111 cards, #222222 borders, white text, #A3A3A3 secondary),
  Inter, extra-bold uppercase headings, small uppercase wide-spaced labels, white primary buttons.
  Colour ONLY for status: yellow pending, green shot, red overdue. Logo: public/logo.png (mirrored R).
  Style reference: reference/website.png (style only, not the layout).
- Stack: Next.js 16 (read node_modules/next/dist/docs before using new APIs), TypeScript, Tailwind v4,
  Supabase (Postgres + Auth + Storage), Vercel. INR, Asia/Kolkata. Mobile-first for staff screens.
- Roles enforced with RLS in supabase/migrations: Owner everything; Manager no salaries;
  Staff only own shoots/tasks/salary slips.
- Phases: (1) login, clients, services, calendar, shoot status [done] (2) dashboard + payments + bills [done] (3) staff, leave, salary [done]
  (4) tasks, edits left, ideas, reminders, 9 am summary [done]
- After every phase: `npm run test:roles` and `npm run test:screens` against the sample data,
  update README.md and DECISIONS.md.
- Marktr is NOT GST-registered (switch in Settings). Managers may create bills; only Owner cancels bills, deletes payments, edits settings.
