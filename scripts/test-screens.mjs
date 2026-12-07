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
  await page.getByText("Double booking warning").waitFor();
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

  for (const path of ["/clients", "/calendar", "/team", "/packages", "/dashboard", "/invoices", "/invoices/new", "/settings"]) {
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

// ---------- Phone width check: nothing wider than the screen ----------
{
  const { ctx, page } = await session("owner", PHONE);
  for (const path of ["/dashboard", "/calendar", "/clients", "/shoots/new", "/packages", "/equipment", "/team", "/shoots", "/invoices", "/invoices/new", "/settings"]) {
    await page.goto(`${BASE}${path}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`375px: ${path} has no sideways scrolling`, overflow <= 1, `${overflow}px too wide`);
  }
  await ctx.close();
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
