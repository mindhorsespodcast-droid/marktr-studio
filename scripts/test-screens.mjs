// Clicks through the real app as each SAMPLE role (phone + desktop sizes)
// and saves screenshots. Run with the app running:
//   BASE=http://localhost:3000 node scripts/test-screens.mjs [screenshot-folder]
import { createRequire } from "node:module";
// Uses the Playwright already on this computer (install it with: npm i -D playwright)
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.argv[2] ?? "screenshots";
fs.mkdirSync(OUT, { recursive: true });
const PASSWORD = "Marktr@Sample1";

let passed = 0, failed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  -> ${detail}` : ""}`);
};

const browser = await chromium.launch();

async function session(who, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/login`);
  await page.fill("#email", `${who}.sample@marktr.test`);
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !["/login", "/"].includes(u.pathname), { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  return { ctx, page, errors };
}
// Our own error boxes (Next.js also has a hidden role=alert announcer, so be specific)
const alertBox = (page) => page.locator("main [role=alert]").first();
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1366, height: 900 };

// ---------- Login screen ----------
{
  const ctx = await browser.newContext({ viewport: PHONE });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await shot(page, "01-login-phone");
  await page.fill("#email", "owner.sample@marktr.test");
  await page.fill("#password", "wrong-password");
  await page.click("button[type=submit]");
  await alertBox(page).waitFor();
  check("Login: wrong password shows a plain-English error", (await alertBox(page).textContent()).includes("don't match"));
  await ctx.close();
}

// ---------- Owner (desktop) ----------
{
  const { ctx, page, errors } = await session("owner", DESKTOP);
  check("Owner lands on the dashboard", page.url().endsWith("/dashboard"));
  check("Dashboard: shows payments pending card", await page.getByText("Payments pending").isVisible());
  check("Dashboard: alerts show the overdue Glow bill", await page.getByText(/bill MKT\/.* overdue/).first().isVisible());
  await shot(page, "02a-owner-dashboard-desktop");
  await page.goto(`${BASE}/calendar`);
  await shot(page, "02-owner-calendar-desktop");

  await page.goto(`${BASE}/clients`);
  check("Owner: clients list shows sample clients", await page.locator("a:visible", { hasText: "SAMPLE Chai Point Cafe" }).first().isVisible());
  await shot(page, "03-owner-clients");

  await page.locator("a:visible", { hasText: "SAMPLE Chai Point Cafe" }).first().click();
  await page.waitForURL(/\/clients\/[0-9a-f-]+$/);
  check("Owner: client page shows package", await page.getByText("SAMPLE Growth").first().isVisible());
  await shot(page, "04-owner-client-detail");

  // Add a client with a bad GST number -> friendly error, typed values kept
  await page.goto(`${BASE}/clients/new`);
  await page.fill("#business_name", "TEST Rooftop Bistro");
  await page.fill("#gst_number", "12345");
  await page.getByRole("button", { name: "Add client" }).click();
  await alertBox(page).waitFor();
  check("Add client: bad GST number explained", (await alertBox(page).textContent()).includes("GST"));
  check("Add client: typed name kept after error", (await page.inputValue("#business_name")) === "TEST Rooftop Bistro");
  await page.fill("#gst_number", "");
  await page.selectOption("#package_id", { label: "SAMPLE Starter · 2 shoots/month" });
  await page.getByRole("button", { name: "Add client" }).click();
  await page.waitForURL(/\/clients\/[0-9a-f-]+$/);
  check("Add client: saved and opened", await page.getByRole("heading", { name: "TEST Rooftop Bistro" }).isVisible());

  // Book a shoot that double-books Ravi -> warning -> Book anyway
  await page.getByRole("link", { name: /Book shoot/ }).click();
  await page.waitForURL(/\/shoots\/new/);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  await page.fill("#shoot_date", today);
  await page.fill("#start_time", "11:00");
  await page.fill("#end_time", "12:00");
  await page.fill("#title", "TEST rooftop reels");
  await page.getByLabel(/SAMPLE Ravi/).check();
  await page.getByLabel(/SAMPLE Sony A7 IV/).check();
  await page.getByRole("button", { name: "Book shoot" }).click();
  await page.getByText("Booking warning").waitFor();
  const warn = await alertBox(page).textContent();
  check("Booking: double-booking warning names Ravi and the camera", warn.includes("SAMPLE Ravi") && warn.includes("Sony A7 IV"), warn);
  check("Booking: form kept values while warning", (await page.inputValue("#title")) === "TEST rooftop reels");
  await shot(page, "05-owner-double-booking-warning");
  await page.getByRole("button", { name: "Book anyway" }).click();
  await page.waitForURL(/\/shoots\/[0-9a-f-]+$/);
  check("Booking: 'Book anyway' saves the shoot", await page.getByText("TEST rooftop reels").isVisible());
  await shot(page, "06-owner-shoot-detail");

  await page.goto(`${BASE}/shoots?view=overdue`);
  check("All shoots: overdue view shows the overdue sample", await page.locator("td:visible", { hasText: "SAMPLE Glow Skin Clinic" }).first().isVisible());
  await page.goto(`${BASE}/packages`);
  await shot(page, "07-owner-packages");
  await page.goto(`${BASE}/team`);
  check("Owner: Team page lists 4 sample people", (await page.getByText(/sample@marktr.test/).count()) === 4);
  await shot(page, "08-owner-team");
  const newEmail = `test.editor${Date.now()}@marktr.test`;
  await page.fill("#full_name", "TEST Editor");
  await page.fill("#email", newEmail);
  await page.fill("#password", "TempPass@123");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByText(/can now log in/).waitFor();
  check("Owner: added a new staff login from the Team page", true);
  {
    const ctx2 = await browser.newContext({ viewport: PHONE });
    const p2 = await ctx2.newPage();
    await p2.goto(`${BASE}/login`);
    await p2.fill("#email", newEmail);
    await p2.fill("#password", "TempPass@123");
    await p2.click("button[type=submit]");
    await p2.waitForURL(/\/my-shoots/, { timeout: 15000 });
    check("New staff member can log in and lands on My shoots", true);
    await ctx2.close();
  }
  check("Owner: no browser errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// ---------- Manager ----------
{
  const { ctx, page } = await session("manager", DESKTOP);
  check("Manager lands on the dashboard", page.url().endsWith("/dashboard"));
  check("Manager: no Settings link in menu", (await page.getByRole("link", { name: "Settings" }).count()) === 0);

  // Manager makes a bill with the bill generator
  await page.goto(`${BASE}/invoices/new`);
  await page.selectOption("#client_id", { label: "SAMPLE Chai Point Cafe" });
  await page.getByRole("button", { name: /Add SAMPLE Growth package/ }).click();
  await page.getByRole("button", { name: "+ Add line" }).click();
  await page.getByLabel("Description").nth(1).fill("TEST Drone shots");
  await page.getByLabel("Rate (₹)").nth(1).fill("7500");
  await page.fill("#discount", "500");
  const totalText = await page.locator("dl").filter({ hasText: "Total" }).last().textContent();
  check("Bill generator: live total 45,000 + 7,500 - 500 = 52,000", totalText.includes("52,000") && totalText.includes("Fifty Two Thousand"), totalText);
  check("Bill generator: says no GST (not registered)", await page.getByText(/No GST/).isVisible());
  await shot(page, "16-manager-bill-generator");
  await page.getByRole("button", { name: "Create bill" }).click();
  await page.waitForURL(/\/invoices\/[0-9a-f-]+$/);
  check("Bill created and opened", await page.getByRole("heading", { name: /MKT\// }).isVisible());
  check("Manager: no Cancel bill button", (await page.getByRole("button", { name: "Cancel bill" }).count()) === 0);
  const wa = await page.getByRole("link", { name: /Send WhatsApp reminder/ }).getAttribute("href");
  const waText = decodeURIComponent(wa.split("text=")[1] ?? "");
  check("WhatsApp reminder: client's number + amount + UPI in message", wa.startsWith("https://wa.me/919876500001") && waText.includes("52,000") && waText.includes("marktr@sampleupi"), waText);
  await page.fill("#amount", "12000");
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByText("Payment recorded.").waitFor();
  check("Payment recorded, balance now 40,000", (await page.locator("dl").first().textContent()).includes("40,000"));
  await shot(page, "17-manager-bill-page");
  const billUrl = page.url();
  await page.goto(billUrl.replace("/invoices/", "/print/invoice/"));
  check("Printable bill: says Invoice, amount in words and UPI QR", await page.getByText("Rupees Fifty Two Thousand Only").isVisible() && await page.getByAltText(/UPI QR code/).isVisible());
  await shot(page, "18-printable-bill");
  check("Manager: no Team link in menu", (await page.getByRole("link", { name: "Team" }).count()) === 0);
  await page.goto(`${BASE}/team`);
  check("Manager: /team redirects away", !page.url().endsWith("/team"));
  await ctx.close();
}

// ---------- Staff (phone): Ravi marks today's shoot ----------
{
  const { ctx, page, errors } = await session("ravi", PHONE);
  check("Staff lands on My shoots", page.url().endsWith("/my-shoots"));
  check("Staff: sees own client", await page.locator("article:visible", { hasText: "SAMPLE Chai Point Cafe" }).first().isVisible());
  check("Staff: does not see Neha's gym shoot", (await page.getByText("SAMPLE Trainer intro videos").count()) === 0);
  await shot(page, "09-staff-my-shoots-phone");

  await page.locator("summary:visible").first().click();
  check("Staff: menu has no Clients/Packages", (await page.getByRole("link", { name: "Clients" }).count()) === 0);
  await shot(page, "10-staff-menu-phone");
  await page.locator("summary:visible").first().click();

  for (const path of ["/clients", "/calendar", "/team", "/packages", "/dashboard", "/invoices", "/invoices/new", "/settings", "/salaries", "/approvals", "/leave"]) {
    await page.goto(`${BASE}${path}`);
    check(`Staff: ${path} is blocked`, !page.url().endsWith(path));
  }

  await page.goto(`${BASE}/my-shoots`);
  const card = page.locator("article", { hasText: "SAMPLE Winter menu reels" });
  await card.getByRole("link", { name: /Mark as Shot/ }).click();
  await page.waitForURL(/mark-shot/);
  await page.getByRole("button", { name: "Mark as Shot" }).click();
  check("Mark as Shot: footage link required", (await alertBox(page).textContent()).includes("footage link"));
  await page.fill("#footage_link", "https://drive.google.com/drive/folders/sample");
  await page.fill("#what_was_shot", "3 reels + slow-mo chai pour");
  await page.fill("#cash_collected", "1500");
  await page.getByRole("button", { name: "+ Add expense" }).click();
  await page.getByLabel("For").fill("Auto fare");
  await page.getByLabel("₹", { exact: true }).fill("180");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  await page.getByLabel("Bill photo").setInputFiles({ name: "bill.png", mimeType: "image/png", buffer: png });
  await shot(page, "11-staff-mark-as-shot-phone");
  await page.getByRole("button", { name: "Mark as Shot" }).click();
  await page.waitForURL(/\/shoots\/[0-9a-f-]+\?done=1/, { timeout: 20000 });
  check("Mark as Shot: saved, shows report", await page.getByText("Marked as Shot by").isVisible());
  check("Mark as Shot: bill photo link shown", await page.getByRole("link", { name: "Bill photo" }).isVisible());
  await shot(page, "12-staff-shoot-after-marking");
  check("Staff: no browser errors", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// ---------- Owner sees the notification and can move back to Pending ----------
{
  const { ctx, page } = await session("owner", PHONE);
  await page.goto(`${BASE}/notifications`);
  check("Owner: got 'marked as Shot' notification", await page.getByText(/SAMPLE Ravi marked SAMPLE Chai Point Cafe/).isVisible());
  await shot(page, "13-owner-notifications-phone");
  await page.getByText(/SAMPLE Ravi marked/).click();
  await page.waitForURL(/\/shoots\//);
  check("Owner: editing task listed on shoot", await page.getByText(/Edit: SAMPLE Chai Point Cafe/).isVisible());
  await page.getByRole("button", { name: /Move to Editing/ }).click();
  await page.getByRole("button", { name: /Move to Client Review/ }).waitFor();
  await page.getByRole("button", { name: "Move back to Pending" }).click();
  await page.getByRole("link", { name: /Mark as Shot/ }).waitFor();
  check("Owner: moved back to Pending", await page.getByText("Pending", { exact: true }).first().isVisible());
  await shot(page, "14-owner-shoot-history-phone");
  await page.goto(`${BASE}/calendar`);
  await shot(page, "15-owner-calendar-phone");
  await page.goto(`${BASE}/dashboard`);
  await shot(page, "19-owner-dashboard-phone");
  await page.goto(`${BASE}/settings`);
  check("Owner: Settings page shows GST switch off", !(await page.getByLabel(/GST-registered/).isChecked()));
  await ctx.close();
}

// ---------- Manager cannot move back to Pending (button hidden) ----------
{
  const { ctx, page } = await session("manager", DESKTOP);
  await page.goto(`${BASE}/shoots?view=past&status=delivered`);
  await page.locator("a[href^='/shoots/']").filter({ hasText: /\d{4}/ }).first().click();
  await page.waitForURL(/\/shoots\/[0-9a-f-]+$/);
  check("Manager: no 'Move back to Pending' button", (await page.getByRole("button", { name: "Move back to Pending" }).count()) === 0);
  await ctx.close();
}


// ---------- Phase 3: owner approvals and salaries (desktop) ----------
const ist = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const plusDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const lastMonth = new Date(Date.UTC(+ist.slice(0, 4), +ist.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);
let managerSlipUrl = "";
{
  const { ctx, page, errors } = await session("owner", DESKTOP);
  check("Owner: menu has Salaries and Approvals", await page.getByRole("link", { name: "Salaries" }).first().isVisible() && await page.getByRole("link", { name: /Approvals/ }).first().isVisible());

  await page.goto(`${BASE}/approvals`);
  check("Approvals: lists leave, per-shoot pay, overtime and expenses",
    await page.getByRole("heading", { name: "Leave requests" }).isVisible() && await page.getByRole("heading", { name: "Overtime" }).isVisible()
    && await page.getByRole("heading", { name: "Shoot expenses" }).isVisible());
  const nehaLeave = page.locator("li", { hasText: "SAMPLE Sister's wedding" });
  check("Approvals: warns that Neha is booked for a shoot on her leave days", await nehaLeave.getByText(/Booked for shoots/).isVisible());
  await shot(page, "20-owner-approvals");
  await nehaLeave.getByRole("button", { name: "Approve" }).click();
  await nehaLeave.waitFor({ state: "detached" });
  check("Approvals: leave approved and removed from the list", true);
  const exp = page.locator("li", { hasText: "SAMPLE Auto fare + props" });
  await exp.locator("input[name=amount]").fill("300");
  await exp.getByRole("button", { name: "Approve" }).click();
  await exp.waitFor({ state: "detached" });
  check("Approvals: expense approved with a changed amount", true);

  await page.goto(`${BASE}/salaries`);
  check("Salaries: lists Ravi, Neha and the Manager as drafts",
    (await page.locator("tr", { hasText: "SAMPLE" }).count()) === 3 && await page.locator("tr", { hasText: "SAMPLE Neha" }).getByText("Draft").isVisible());
  await shot(page, "21-owner-salaries");

  await page.locator("tr", { hasText: "SAMPLE Ravi" }).getByRole("link", { name: "Open" }).click();
  await page.waitForURL(/\/salaries\/[0-9a-f-]+/);
  check("Salary draft: shows the expense pay-back of ₹300", await page.getByText(/Expense pay-back: SAMPLE Auto fare/).isVisible() && await page.getByText("₹300").first().isVisible());
  await shot(page, "22-owner-salary-draft");
  page.once("dialog", (d) => d.accept());
  await page.fill("#adjustment", "250");
  await page.getByRole("button", { name: "Finalise salary" }).click();
  await alertBox(page).waitFor();
  check("Finalise: adjustment without a reason is explained", (await alertBox(page).textContent()).includes("reason"));
  await page.fill("#adjustment_note", "Travel allowance");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Finalise salary" }).click();
  await page.getByRole("link", { name: "Print / PDF slip" }).waitFor();
  check("Finalise: slip created with the adjustment", await page.getByText("Adjustment: Travel allowance").isVisible());
  await page.getByRole("button", { name: "Mark as paid" }).click();
  await page.getByText("Marked as paid.").waitFor();
  check("Mark as paid works", await page.getByText(/Paid on/).isVisible());
  await shot(page, "23-owner-salary-slip-paid");
  const print = await page.getByRole("link", { name: "Print / PDF slip" }).getAttribute("href");
  await page.goto(`${BASE}${print}`);
  check("Printable salary slip: earnings, deductions and net pay", await page.getByText("Net pay").isVisible() && await page.getByText("Total earnings").isVisible() && await page.getByText("Total deductions").isVisible());
  await shot(page, "24-printable-salary-slip");

  await page.goto(`${BASE}/salaries?m=${lastMonth}`);
  await page.locator("tr", { hasText: "SAMPLE Manager" }).getByRole("link", { name: "Open" }).click();
  await page.getByRole("link", { name: "Print / PDF slip" }).waitFor();
  managerSlipUrl = await page.getByRole("link", { name: "Print / PDF slip" }).getAttribute("href");

  await page.goto(`${BASE}/team`);
  await page.locator("li", { hasText: "neha.sample@marktr.test" }).getByRole("link", { name: /Pay details/ }).click();
  await page.waitForURL(/\/team\/[0-9a-f-]+$/);
  check("Pay page: Neha's 2 clients and monthly total", await page.getByText("₹6,500/month now").isVisible());
  await page.fill("#bonus_amount", "1500");
  await page.fill("#bonus_reason", "TEST festive bonus");
  await page.getByRole("button", { name: "+ Add bonus" }).click();
  await page.getByText("Bonus saved.").waitFor();
  check("Pay page: bonus added", await page.getByText("TEST festive bonus").isVisible());
  await shot(page, "25-owner-person-pay-page");

  await page.goto(`${BASE}/clients`);
  await page.locator("a:visible", { hasText: "SAMPLE Glow Skin Clinic" }).first().click();
  await page.waitForURL(/\/clients\/[0-9a-f-]+$/);
  check("Client page (owner): shows who handles the client and their pay", await page.getByRole("heading", { name: "Who handles this client" }).isVisible() && await page.getByText("₹2,500/month").isVisible());
  check("Owner: no browser errors (Phase 3)", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// ---------- Phase 3: manager sees leave, not money ----------
{
  const { ctx, page } = await session("manager", DESKTOP);
  check("Manager: menu has Leave but no Salaries/Approvals",
    await page.getByRole("link", { name: "Leave" }).first().isVisible() && (await page.getByRole("link", { name: "Salaries" }).count()) === 0 && (await page.getByRole("link", { name: /Approvals/ }).count()) === 0);
  for (const path of ["/salaries", "/approvals"]) {
    await page.goto(`${BASE}${path}`);
    check(`Manager: ${path} is blocked`, !page.url().endsWith(path));
  }
  await page.goto(`${BASE}${managerSlipUrl}`);
  check("Manager: can open their OWN salary slip", await page.getByText("Net pay").isVisible());
  await page.goto(`${BASE}/leave?m=${plusDays(ist, 5).slice(0, 7)}`);
  check("Leave page: shows Neha's approved leave", await page.getByText("SAMPLE Sister's wedding").isVisible());
  await shot(page, "26-manager-leave");
  await page.goto(`${BASE}/clients`);
  await page.locator("a:visible", { hasText: "SAMPLE Glow Skin Clinic" }).first().click();
  await page.waitForURL(/\/clients\/[0-9a-f-]+$/);
  check("Manager: client page hides who-is-paid-what", (await page.getByText("Who handles this client").count()) === 0);

  await page.goto(`${BASE}/shoots/new`);
  await page.selectOption("#client_id", { label: "SAMPLE FitZone Gym" });
  await page.fill("#shoot_date", plusDays(ist, 5));
  await page.fill("#start_time", "16:00");
  await page.fill("#end_time", "17:00");
  await page.getByLabel(/SAMPLE Neha/).check();
  await page.getByRole("button", { name: "Book shoot" }).click();
  await page.getByText("Booking warning").waitFor();
  check("Booking: warns that Neha is on leave", (await alertBox(page).textContent()).includes("SAMPLE Neha is on leave"));
  await shot(page, "27-booking-leave-warning");
  await ctx.close();
}

// ---------- Phase 3: staff My pay (phone) ----------
{
  const { ctx, page, errors } = await session("ravi", PHONE);
  await page.locator("summary:visible").first().click();
  check("Staff: menu has My pay", await page.getByRole("link", { name: "My pay" }).isVisible());
  await page.getByRole("link", { name: "My pay" }).click();
  await page.waitForURL(/\/my-pay$/);
  check("My pay: shows own slips (last month paid, this month paid)", (await page.getByText("Paid", { exact: true }).count()) >= 2);
  check("My pay: shows advance still owed", await page.getByText(/still to pay back/i).isVisible());
  await page.fill("#from_date", plusDays(ist, 20));
  await page.fill("#reason", "TEST trip");
  await page.getByRole("button", { name: "Send request" }).click();
  await page.getByText("Leave request sent to the owner.").waitFor();
  check("My pay: leave request sent", await page.getByText("TEST trip").isVisible());
  await page.fill("#hours", "2");
  await page.fill("#ot_reason", "TEST late edit");
  await page.getByRole("button", { name: "Send claim" }).click();
  await page.getByText("Overtime claim sent to the owner.").waitFor();
  check("My pay: overtime claim sent and shows ₹400 waiting", await page.getByText(/TEST late edit/).isVisible() && await page.getByText("₹400").first().isVisible());
  await shot(page, "28-staff-my-pay-phone");
  const own = await page.locator("a[href^='/print/salary/']").first().getAttribute("href");
  await page.goto(`${BASE}${own}`);
  check("Staff: can open own slip", await page.getByText("Net pay").isVisible());
  await shot(page, "29-staff-salary-slip-phone");
  await page.goto(`${BASE}${managerSlipUrl}`);
  check("Staff: cannot open the manager's slip", !(await page.getByText("Net pay").isVisible()));
  for (const path of ["/team/" + "00000000-0000-0000-0000-000000000000", "/salaries/00000000-0000-0000-0000-000000000000"]) {
    await page.goto(`${BASE}${path}`);
    check(`Staff: ${path.split("/")[1]} pages blocked`, !page.url().includes(path));
  }
  check("Staff: no browser errors (Phase 3)", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// ---------- Phase 4: tasks, edits left, ideas, reminders (owner, desktop) ----------
{
  const { ctx, page, errors } = await session("owner", DESKTOP);
  page.on("dialog", (d) => d.accept());
  await page.goto(`${BASE}/tasks`);
  check("Tasks board: shows the 4 columns", await page.locator("#col-in_review").isVisible() && await page.locator("#col-done").isVisible());
  check("Tasks board: overdue task is flagged", await page.getByText(/past the deadline/).isVisible());
  await shot(page, "30-owner-tasks-board");

  await page.getByRole("link", { name: /SAMPLE Edit: Festive offer reel/ }).first().click();
  await page.waitForURL(/\/tasks\/[0-9a-f-]+$/);
  check("Task page: shows reels left this month", await page.getByText("7 left this month").isVisible());
  await shot(page, "31-owner-task-review");
  await page.fill("#d-reels", "2");
  await page.getByRole("button", { name: "Approve as Done" }).click();
  await page.getByRole("button", { name: "Reopen task" }).waitFor();
  check("Task page: approve as Done with 2 reels", await page.getByRole("button", { name: "Reopen task" }).isVisible());
  await shot(page, "32-owner-task-done");

  await page.goto(`${BASE}/dashboard`);
  check("Dashboard: edits left column and tasks card", await page.getByRole("columnheader", { name: "Edits left" }).isVisible() && await page.getByText("Tasks due / late").isVisible());
  check("Dashboard: Chai Point has 5 reels left", await page.locator("tr", { hasText: "SAMPLE Chai Point Cafe" }).getByText("5 reels").isVisible());
  check("Dashboard: overdue task alert", await page.getByText(/before\/after carousel.*was due/).isVisible());
  check("Dashboard: Edits pending card", await page.getByText("Edits pending").isVisible());
  await shot(page, "33-owner-dashboard-phase4");
  await page.getByRole("link", { name: /Edits pending/ }).click();
  await page.waitForURL(/view=edit/);
  check("Edits pending opens the Edit pending list", (await page.locator("a[aria-current=page]", { hasText: "Edit pending" }).count()) === 1);
  await shot(page, "33b-owner-edit-pending");
  await page.goto(`${BASE}/dashboard`);

  await page.getByRole("link", { name: "SAMPLE Chai Point Cafe" }).first().click();
  await page.waitForURL(/\/clients\/[0-9a-f-]+$/);
  check("Client page: edits this month section", await page.getByRole("heading", { name: "Edits this month" }).isVisible());
  await page.getByRole("heading", { name: "Edits this month" }).scrollIntoViewIfNeeded();
  await shot(page, "34-owner-client-edits");

  await page.goto(`${BASE}/packages`);
  check("Packages: shows edits per month", await page.getByText("8 reels · 1 video · 20 photos · 4 posts / month").isVisible());

  await page.goto(`${BASE}/ideas`);
  check("Ideas: approved idea listed first", (await page.locator("main li p.font-bold").first().textContent()).includes("Day in the life"));
  await page.fill("#title", "TEST Diwali lights reel");
  await page.getByRole("button", { name: "Add idea" }).click();
  await page.getByText("Idea added. Thanks!").waitFor();
  check("Ideas: owner adds an idea", await page.getByText("TEST Diwali lights reel").isVisible());
  await shot(page, "35-owner-ideas");

  await page.goto(`${BASE}/reminders`);
  await page.fill("#message", "TEST Renew FitZone package");
  await page.fill("#date", "2027-01-05");
  await page.getByRole("button", { name: "Set reminder" }).click();
  await page.getByText(/Reminder set/).waitFor();
  check("Reminders: owner sets a reminder", await page.getByText("TEST Renew FitZone package").isVisible());
  await shot(page, "36-owner-reminders");
  check("Owner: no browser errors (Phase 4)", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// ---------- Phase 4: staff (phone) ----------
{
  const { ctx, page, errors } = await session("ravi", PHONE);
  page.on("dialog", (d) => d.accept());
  await page.goto(`${BASE}/my-tasks`);
  check("My tasks: Ravi sees his tasks", await page.getByText("SAMPLE Chai Point - Instagram posts for the week").isVisible());
  check("My tasks: no one else's tasks", !(await page.getByText("SAMPLE Edit: Festive offer reel").isVisible()));
  await shot(page, "37-staff-my-tasks-phone");
  await page.getByRole("link", { name: /Instagram posts for the week/ }).click();
  await page.waitForURL(/\/tasks\/[0-9a-f-]+$/);
  await page.getByRole("button", { name: "Start working" }).click();
  await page.getByRole("button", { name: "Send for review" }).waitFor();
  check("Task page (staff): no Approve as Done", !(await page.getByRole("button", { name: "Approve as Done" }).isVisible()));
  await page.getByRole("button", { name: "Send for review" }).click();
  await page.getByRole("button", { name: "Back to In progress" }).waitFor();
  check("Task page (staff): sent for review", true);
  await shot(page, "38-staff-task-phone");

  await page.goto(`${BASE}/ideas`);
  check("Ideas (staff): no Turn into task", (await page.getByRole("link", { name: "Turn into task" }).count()) === 0);
  await page.fill("#title", "TEST Chai rain reel 2");
  await page.getByRole("button", { name: "Add idea" }).click();
  await page.getByText("Idea added. Thanks!").waitFor();
  check("Ideas (staff): Ravi adds an idea", await page.getByText("TEST Chai rain reel 2").isVisible());
  await shot(page, "39-staff-ideas-phone");

  await page.goto(`${BASE}/reminders`);
  check("Reminders (staff): can't pick another person", (await page.locator("#for_user").count()) === 0);
  check("Reminders (staff): sees reminder from owner", await page.getByText("SAMPLE Charge camera batteries for tomorrow").isVisible());
  await shot(page, "40-staff-reminders-phone");

  await page.goto(`${BASE}/tasks`);
  check("Staff: tasks board blocked", !page.url().endsWith("/tasks"));
  check("Staff: no browser errors (Phase 4)", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// ---------- Phone width check: nothing wider than the screen ----------
{
  const { ctx, page } = await session("owner", PHONE);
  for (const path of ["/dashboard", "/calendar", "/clients", "/shoots/new", "/packages", "/equipment", "/team", "/shoots", "/invoices", "/invoices/new", "/settings", "/salaries", "/approvals", "/leave", "/my-pay", "/tasks", "/tasks/new", "/my-tasks", "/ideas", "/reminders"]) {
    await page.goto(`${BASE}${path}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`375px: ${path} has no sideways scrolling`, overflow <= 1, `${overflow}px too wide`);
  }
  await ctx.close();
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
