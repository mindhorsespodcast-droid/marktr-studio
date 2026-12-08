// Logs in as each SAMPLE person and checks the database's privacy rules.
// Run:  npm run test:roles      (needs the sample data loaded)
//
// It makes real changes to SAMPLE shoots, so run it on a test database
// (local, or before you delete the sample data) - never with real data only.

import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!URL || !KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local");
  process.exit(1);
}
const PASSWORD = "Marktr@Sample1";

let passed = 0;
let failed = 0;
function check(name, ok, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  -> ${detail}` : ""}`);
}

async function as(who) {
  const sb = createClient(URL, KEY, { auth: { persistSession: false } });
  const { error } = await sb.auth.signInWithPassword({ email: `${who}.sample@marktr.test`, password: PASSWORD });
  if (error) throw new Error(`Could not log in as ${who}: ${error.message}`);
  return sb;
}

const anon = createClient(URL, KEY, { auth: { persistSession: false } });
const owner = await as("owner");
const manager = await as("manager");
const ravi = await as("ravi");
const neha = await as("neha");

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

// ---------- Logged out ----------
{
  const { data } = await anon.from("clients").select("id");
  check("Logged out: sees no clients", !data || data.length === 0);
  const { data: s } = await anon.from("shoots").select("id");
  check("Logged out: sees no shoots", !s || s.length === 0);
}

// ---------- Owner ----------
{
  const { data } = await owner.from("clients").select("id").ilike("business_name", "SAMPLE%");
  check("Owner: sees all 3 sample clients", data?.length === 3, JSON.stringify(data));
  const { data: s } = await owner.from("shoots").select("id").ilike("title", "SAMPLE%").not("title", "ilike", "SAMPLE past%");
  check("Owner: sees all 7 current sample shoots", s?.length === 7, String(s?.length));
}

// ---------- Manager ----------
const { data: cafe } = await manager.from("clients").select("id").eq("business_name", "SAMPLE Chai Point Cafe").single();
{
  check("Manager: can read clients", Boolean(cafe?.id));
  const { data: pk } = await manager.from("packages").select("id").ilike("name", "SAMPLE%");
  check("Manager: can read packages", pk?.length === 3);
  const { error } = await manager.from("clients").update({ notes: "Updated by manager test" }).eq("id", cafe.id);
  check("Manager: can edit a client", !error, error?.message);

  const { data: me } = await manager.auth.getUser();
  const { data: rows, error: e2 } = await manager.from("profiles").update({ role: "owner" }).eq("id", me.user.id).select();
  check("Manager: cannot make themselves Owner", Boolean(e2) || rows?.length === 0, "role change went through");

  const { data: ravP } = await manager.from("profiles").select("id").eq("email", "ravi.sample@marktr.test").single();
  await manager.from("profiles").update({ role: "manager" }).eq("id", ravP.id);
  const { data: ravAfter } = await owner.from("profiles").select("role").eq("id", ravP.id).single();
  check("Manager: cannot change someone else's role", ravAfter?.role === "staff", ravAfter?.role);

  const { data: conflicts } = await manager.rpc("booking_conflicts", {
    p_date: today, p_start: "11:00", p_end: "12:30",
    p_staff_ids: [ravP.id], p_equipment_ids: [],
  });
  check("Manager: double-booking check finds Ravi's 10:00-13:00 shoot", conflicts?.some((c) => c.kind === "staff"), JSON.stringify(conflicts));

  // Cancelled -> "Shot" without the form must be refused
  const { data: canc } = await manager.from("shoots").select("id").eq("status", "cancelled").ilike("title", "SAMPLE%").single();
  const { error: e4 } = await manager.from("shoots").update({ status: "shot" }).eq("id", canc.id);
  check("Manager: cannot set Shot without the Mark as Shot form", Boolean(e4));
}

// ---------- Staff (Ravi) ----------
let raviToday;
{
  const { data: cl } = await ravi.from("clients").select("id");
  check("Staff: cannot read the clients table (GST, notes, packages)", (cl?.length ?? 0) === 0);
  const { data: pk } = await ravi.from("packages").select("id");
  check("Staff: cannot read packages / prices", (pk?.length ?? 0) === 0);

  const { data: mine } = await ravi.from("shoots").select("id, title").not("title", "ilike", "SAMPLE past%");
  const titles = (mine ?? []).map((s) => s.title);
  check("Staff: sees only own current shoots (4)", mine?.length === 4, titles.join(", "));
  check("Staff: does NOT see Neha's gym shoot", !titles.includes("SAMPLE Trainer intro videos"));

  const { data: view } = await ravi.from("my_shoots").select("*").eq("shoot_date", today);
  raviToday = view?.[0];
  check("Staff: 'my shoots' shows client name, team and equipment",
    raviToday?.client_name === "SAMPLE Chai Point Cafe" && raviToday?.equipment?.includes("Sony"), JSON.stringify(raviToday));

  const { error: e1 } = await ravi.from("clients").insert({ business_name: "Hacker client" });
  check("Staff: cannot add a client", Boolean(e1));

  const { data: upd } = await ravi.from("shoots").update({ location: "changed" }).eq("id", raviToday.id).select();
  check("Staff: cannot edit shoot details directly", (upd?.length ?? 0) === 0);

  const { data: me } = await ravi.auth.getUser();
  const { data: r2, error: e2 } = await ravi.from("profiles").update({ role: "owner" }).eq("id", me.user.id).select();
  check("Staff: cannot change own role", Boolean(e2) || r2?.length === 0);

  const { data: lg } = await ravi.from("shoot_status_log").select("id");
  check("Staff: cannot read status history of all shoots", (lg?.length ?? 0) === 0);

  // Neha's shoot today: Ravi must not be able to mark it
  const { data: nehaShoot } = await owner.from("shoots").select("id").eq("title", "SAMPLE Trainer intro videos").single();
  const { error: e3 } = await ravi.rpc("mark_as_shot", {
    p_shoot_id: nehaShoot.id, p_footage_link: "https://drive.google.com/x",
    p_actual_start: "12:00", p_actual_end: "13:00", p_what_was_shot: "x",
  });
  check("Staff: cannot mark someone else's shoot as Shot", Boolean(e3));

  const { error: e4 } = await ravi.rpc("mark_as_shot", {
    p_shoot_id: raviToday.id, p_footage_link: "",
    p_actual_start: "10:00", p_actual_end: "13:00", p_what_was_shot: "3 reels",
  });
  check("Staff: footage link is required", Boolean(e4) && /footage/i.test(e4.message), e4?.message);

  // Upload a bill photo into own folder, then mark as shot with it
  const path = `${me.user.id}/test-bill-${Date.now()}.png`;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  const { error: up } = await ravi.storage.from("bills").upload(path, png, { contentType: "image/png" });
  check("Staff: can upload a bill photo to own folder", !up, up?.message);
  const { error: up2 } = await ravi.storage.from("bills").upload(`someone-else/x-${Date.now()}.png`, png, { contentType: "image/png" });
  check("Staff: cannot upload into someone else's folder", Boolean(up2));

  const { error: e5 } = await ravi.rpc("mark_as_shot", {
    p_shoot_id: raviToday.id, p_footage_link: "https://drive.google.com/drive/folders/test",
    p_actual_start: "10:10", p_actual_end: "13:05", p_what_was_shot: "3 reels + pour slow-mo",
    p_issues: "Light flickered once", p_cash_collected: 2000, p_content_ideas: "Chai + rain reel",
    p_expenses: [{ description: "Auto fare", amount: 180, bill_photo_path: path }],
  });
  check("Staff: can mark OWN shoot as Shot (with expense + bill photo)", !e5, e5?.message);

  const { error: e6 } = await ravi.rpc("mark_as_shot", {
    p_shoot_id: raviToday.id, p_footage_link: "https://drive.google.com/x",
    p_actual_start: "10:00", p_actual_end: "13:00", p_what_was_shot: "again",
  });
  check("Staff: cannot mark the same shoot twice", Boolean(e6));

  const { data: nehaBills } = await neha.storage.from("bills").list(me.user.id);
  check("Other staff: cannot see Ravi's bill photos", (nehaBills?.length ?? 0) === 0);
}

// ---------- After Mark as Shot ----------
{
  const { data: rep } = await owner.from("shoot_reports").select("marked_by, marked_at, cash_collected").eq("shoot_id", raviToday.id).single();
  const { data: raviP } = await owner.from("profiles").select("id").eq("email", "ravi.sample@marktr.test").single();
  check("Saved who marked it and when", rep?.marked_by === raviP.id && Boolean(rep?.marked_at));

  const { data: n } = await owner.from("notifications").select("message").ilike("message", "%Chai Point%");
  check("Owner got a notification", n?.length >= 1, JSON.stringify(n));
  const { data: mn } = await manager.from("notifications").select("message").ilike("message", "%marked%Shot%");
  check("Manager does not see the owner's notifications", (mn?.length ?? 0) === 0);

  const { data: t } = await owner.from("tasks").select("title, deadline, links").eq("shoot_id", raviToday.id);
  check("Editing task was created", t?.length === 1 && t[0].title.startsWith("Edit:"), JSON.stringify(t));

  const { data: exp } = await owner.from("shoot_expenses").select("amount, bill_photo_path").eq("shoot_id", raviToday.id);
  check("Expense with bill photo saved", exp?.length === 1 && Number(exp[0].amount) === 180);

  const { data: spay } = await owner.from("shoot_pay").select("amount, status, staff_id").eq("shoot_id", raviToday.id);
  check("Phase 3: per-shoot pay (₹500) waiting for approval after Mark as Shot",
    spay?.length === 1 && spay[0].staff_id === raviP.id && Number(spay[0].amount) === 500 && spay[0].status === "waiting", JSON.stringify(spay));

  const { error: m1 } = await manager.from("shoots").update({ status: "editing" }).eq("id", raviToday.id);
  check("Manager: can move Shot -> Editing", !m1, m1?.message);

  const { error: m2 } = await manager.from("shoots").update({ status: "pending" }).eq("id", raviToday.id);
  check("Manager: CANNOT move it back to Pending", Boolean(m2));

  const { error: o1 } = await owner.from("shoots").update({ status: "pending" }).eq("id", raviToday.id);
  check("Owner: CAN move it back to Pending", !o1, o1?.message);

  const { data: spay2 } = await owner.from("shoot_pay").select("id").eq("shoot_id", raviToday.id);
  check("Phase 3: per-shoot pay removed when the shoot goes back to Pending", (spay2?.length ?? 0) === 0);

  const { data: hist } = await owner.from("shoot_reports").select("superseded_at").eq("shoot_id", raviToday.id);
  check("Old report kept as history after reopening", hist?.length === 1 && hist[0].superseded_at !== null);

  const { data: log } = await owner.from("shoot_status_log").select("from_status, to_status").eq("shoot_id", raviToday.id).order("id");
  check("Status history logged (pending > shot > editing > pending)",
    log?.map((l) => l.to_status).join(">") === "pending>shot>editing>pending", JSON.stringify(log));
}

// ---------- Phase 2: bills, payments, settings, dashboard ----------
{
  const month = `${today.slice(0, 7)}-01`;
  const { data: sum } = await owner.rpc("client_month_summary", { p_month: month });
  const row = (n) => sum?.find((r) => r.client_name === n);
  check("Dashboard: Chai Point carries 1 shoot forward (4 + 1 - 1 done = 4 left)",
    row("SAMPLE Chai Point Cafe")?.carried_in === 1 && row("SAMPLE Chai Point Cafe")?.remaining === 4, JSON.stringify(row("SAMPLE Chai Point Cafe")));
  check("Dashboard: Glow Skin is set to expire, so nothing carries", row("SAMPLE Glow Skin Clinic")?.carried_in === 0);
  check("Dashboard: FitZone carries 2 (8 + 2 = 10 left)", row("SAMPLE FitZone Gym")?.remaining === 10, JSON.stringify(row("SAMPLE FitZone Gym")));
  check("Dashboard: Glow shows Rs 23,000 payment due", Number(row("SAMPLE Glow Skin Clinic")?.payment_due) === 23000);

  // Staff see no money at all
  const { data: si } = await ravi.from("invoices").select("id");
  const { data: sv } = await ravi.from("invoice_summary").select("id");
  const { data: sp } = await ravi.from("payments").select("id");
  const { data: ss } = await ravi.from("agency_settings").select("id");
  const { data: sd } = await ravi.rpc("client_month_summary", { p_month: month });
  check("Staff: cannot see bills, payments, settings or dashboard numbers",
    !si?.length && !sv?.length && !sp?.length && !ss?.length && !sd?.length);
  const { data: cafeForStaff } = await owner.from("clients").select("id").eq("business_name", "SAMPLE Chai Point Cafe").single();
  const { error: se } = await ravi.rpc("save_invoice", { p_id: null, p_client_id: cafeForStaff.id, p_issue_date: today, p_due_date: today, p_items: [{ description: "x", rate: 1 }] });
  check("Staff: cannot create a bill", Boolean(se));

  // Manager creates a bill and records a payment
  const { data: before } = await manager.from("invoices").select("seq").order("seq", { ascending: false }).limit(1);
  const { data: newId, error: me1 } = await manager.rpc("save_invoice", {
    p_id: null, p_client_id: cafeForStaff.id, p_issue_date: today, p_due_date: today,
    p_items: [{ description: "TEST reel pack", quantity: 3, rate: 3333.33 }], p_discount: 0,
  });
  check("Manager: can create a bill", !me1, me1?.message);
  const { data: nb } = await manager.from("invoice_summary").select("*").eq("id", newId).single();
  check("Bill number is the next in sequence", nb?.seq === (before?.[0]?.seq ?? 0) + 1 && nb?.invoice_no.startsWith("MKT/"), nb?.invoice_no);
  check("Not GST-registered: no GST added, total rounded to whole rupees", Number(nb?.tax_amount) === 0 && Number(nb?.total) === 10000, String(nb?.total));
  const { data: mrow } = await manager.auth.getUser();
  const { error: pe } = await manager.from("payments").insert({ invoice_id: newId, amount: 4000, mode: "upi", recorded_by: mrow.user.id });
  check("Manager: can record a payment", !pe, pe?.message);
  const { data: nb2 } = await manager.from("invoice_summary").select("balance, payment_state").eq("id", newId).single();
  check("Balance updates after payment (10,000 - 4,000 = 6,000)", Number(nb2?.balance) === 6000, JSON.stringify(nb2));

  const { error: ce } = await manager.from("invoices").update({ status: "cancelled" }).eq("id", newId);
  check("Manager: cannot cancel a bill", Boolean(ce));
  const { data: pd } = await manager.from("payments").delete().eq("invoice_id", newId).select();
  check("Manager: cannot delete a payment", (pd?.length ?? 0) === 0);
  await manager.from("agency_settings").update({ upi_id: "hacked@upi" }).eq("id", 1);
  const { data: st } = await owner.from("agency_settings").select("upi_id").eq("id", 1).single();
  check("Manager: cannot change settings (bank/UPI)", st?.upi_id !== "hacked@upi");

  // Owner cancels; nothing more can be done to that bill
  const { error: oc } = await owner.from("invoices").update({ status: "cancelled" }).eq("id", newId);
  check("Owner: can cancel a bill", !oc, oc?.message);
  const { error: pc } = await manager.from("payments").insert({ invoice_id: newId, amount: 100, mode: "cash", recorded_by: mrow.user.id });
  check("No payments on a cancelled bill", Boolean(pc));
  const { error: ec } = await manager.rpc("save_invoice", { p_id: newId, p_client_id: cafeForStaff.id, p_issue_date: today, p_due_date: today, p_items: [{ description: "x", rate: 1 }] });
  check("Cancelled bills can't be edited", Boolean(ec));
  const { error: nc } = await owner.from("invoices").update({ invoice_no: "MKT/HACK/1" }).eq("id", newId);
  check("Bill numbers can't be changed", Boolean(nc));
}


// ---------- Phase 3: salaries, leave, overtime, advances ----------
{
  const id = async (who) => (await owner.from("profiles").select("id").eq("email", `${who}.sample@marktr.test`).single()).data.id;
  const raviId = await id("ravi"), nehaId = await id("neha"), mgrId = await id("manager");
  const month = `${today.slice(0, 7)}-01`;
  const lm = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 2, 1));
  const lastMonth = lm.toISOString().slice(0, 10);
  const daysLast = new Date(Date.UTC(lm.getUTCFullYear(), lm.getUTCMonth() + 1, 0)).getUTCDate();
  const daysThis = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0)).getUTCDate();
  const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const preview = async (staff) => (await owner.rpc("salary_preview", { p_month: month, p_staff: staff })).data?.[0];
  const line = (calc, kind, label) => (calc?.lines ?? []).filter((l) => l.kind === kind && (!label || l.label.includes(label)));

  // Manager: no money at all, but can see leave dates
  const { data: msl } = await manager.from("salary_slips").select("staff_id");
  check("Manager: sees only their own salary slip", (msl ?? []).every((x) => x.staff_id === mgrId) && msl?.length === 1, JSON.stringify(msl));
  for (const t of ["staff_pay", "client_handlers", "advances", "bonuses", "shoot_pay", "overtime"]) {
    const { data } = await manager.from(t).select("*");
    check(`Manager: cannot see ${t.replace("_", " ")}`, (data?.length ?? 0) === 0, `${data?.length} rows`);
  }
  const { error: mp } = await manager.rpc("salary_preview", { p_month: month });
  check("Manager: cannot open salaries", Boolean(mp));
  const { data: ml } = await manager.from("leaves").select("id, staff_id");
  check("Manager: can see everyone's leave dates", (ml?.length ?? 0) >= 3, String(ml?.length));
  const { data: lc } = await manager.rpc("leave_clashes", { p_date: addDays(today, 5), p_staff_ids: [nehaId] });
  check("Manager: booking warns that Neha asked for leave", lc?.length === 1, JSON.stringify(lc));
  const { data: anyLeave } = await manager.from("leaves").select("id").eq("staff_id", nehaId).eq("status", "requested").limit(1);
  const { error: md } = await manager.rpc("decide_item", { p_kind: "leave", p_id: anyLeave?.[0]?.id, p_approve: true });
  check("Manager: cannot approve leave", Boolean(md));
  const { error: mi } = await manager.from("staff_pay").insert({ staff_id: mgrId, fixed_salary: 999999 });
  check("Manager: cannot give themselves a salary", Boolean(mi));

  // Staff: only their own
  const { data: rs } = await ravi.from("salary_slips").select("staff_id, month");
  check("Staff: sees only own salary slip (1)", rs?.length === 1 && rs[0].staff_id === raviId, JSON.stringify(rs));
  for (const t of ["staff_pay", "client_handlers"]) {
    const { data } = await ravi.from(t).select("*");
    check(`Staff: cannot see ${t.replace("_", " ")} (rates, client amounts)`, (data?.length ?? 0) === 0);
  }
  const { data: ra } = await ravi.from("advances").select("staff_id");
  check("Staff: sees own advance", ra?.length === 1 && ra[0].staff_id === raviId);
  const { data: na } = await neha.from("advances").select("id");
  check("Staff: cannot see other people's advances", (na?.length ?? 0) === 0);
  const { data: nl } = await neha.from("leaves").select("staff_id");
  check("Staff: sees only own leave", (nl ?? []).every((l) => l.staff_id === nehaId) && nl?.length === 1, JSON.stringify(nl));
  const { error: rpe } = await ravi.rpc("salary_preview", { p_month: month });
  check("Staff: cannot open salaries", Boolean(rpe));
  const { data: ravSlip } = await owner.from("salary_slips").select("id").eq("staff_id", raviId).single();
  const { data: nehaSees } = await neha.from("salary_slips").select("id").eq("id", ravSlip.id);
  check("Staff: cannot open someone else's slip", (nehaSees?.length ?? 0) === 0);
  const { data: hack } = await ravi.from("salary_slips").update({ payable: 999999 }).eq("id", ravSlip.id).select();
  check("Staff: cannot change own slip", (hack?.length ?? 0) === 0);
  const { error: sp1 } = await ravi.rpc("set_salary_paid", { p_slip: ravSlip.id, p_paid: false });
  check("Staff: cannot mark salary paid/unpaid", Boolean(sp1));
  const { error: ins } = await ravi.from("leaves").insert({ staff_id: raviId, from_date: today, to_date: today, status: "approved" });
  check("Staff: cannot approve own leave by writing it directly", Boolean(ins));
  const { error: lf } = await ravi.rpc("request_leave", { p_from: addDays(today, 30), p_to: addDays(today, 30), p_staff: nehaId });
  check("Staff: cannot ask for leave for someone else", Boolean(lf));
  const { data: lv, error: le } = await ravi.rpc("request_leave", { p_from: addDays(today, 40), p_to: addDays(today, 41), p_reason: "test" });
  check("Staff: can ask for leave", !le && Boolean(lv), le?.message);
  const { error: dup } = await ravi.rpc("request_leave", { p_from: addDays(today, 41), p_to: addDays(today, 41) });
  check("Staff: overlapping leave is refused", Boolean(dup));
  const { count: cl } = await ravi.from("leaves").delete({ count: "exact" }).eq("id", lv);
  check("Staff: can cancel own leave request", cl === 1);
  const { error: of } = await ravi.rpc("claim_overtime", { p_work_date: addDays(today, 2), p_hours: 2, p_reason: "future" });
  check("Staff: cannot claim overtime for a future day", Boolean(of));
  const { data: ot, error: oe } = await ravi.rpc("claim_overtime", { p_work_date: today, p_hours: 1, p_reason: "test claim" });
  check("Staff: can claim overtime", !oe, oe?.message);
  const { data: otRow } = await ravi.from("overtime").select("amount").eq("id", ot).single();
  check("Overtime claim priced at their rate (1 h x ₹200)", Number(otRow?.amount) === 200, JSON.stringify(otRow));
  const { count: wd } = await ravi.from("overtime").delete({ count: "exact" }).eq("id", ot);
  check("Staff: can withdraw own waiting claim", wd === 1);
  const { error: rd } = await ravi.rpc("decide_item", { p_kind: "overtime", p_id: ot, p_approve: true });
  check("Staff: cannot approve anything", Boolean(rd));
  const { data: no } = await owner.from("notifications").select("message").ilike("message", "%claimed%overtime%");
  check("Owner notified about overtime claims", (no?.length ?? 0) >= 1);

  // Last month's slip (from the sample data)
  const { data: last } = await owner.from("salary_slips").select("*").eq("staff_id", raviId).eq("month", lastMonth).single();
  const L = { lines: last?.lines };
  check("Slip: fixed ₹15,000 + client ₹3,000",
    line(L, "fixed")[0]?.amount === 15000 && line(L, "client")[0]?.amount === 3000, JSON.stringify(last?.lines));
  check(`Slip: 2 days leave, 1 paid -> 1 unpaid day cut (₹15,000 ÷ ${daysLast})`,
    line(L, "leave")[0]?.amount === -Math.round(15000 / daysLast) && Number(last?.unpaid_days) === 1);
  check("Slip: advance cut ₹2,000", line(L, "advance")[0]?.amount === -2000);
  check("Slip: totals add up", Number(last.payable) === L.lines.reduce((a, l) => a + l.amount, 0) && Number(last.earnings) - Number(last.deductions) === Number(last.payable));
  check("Slip: numbered MKT/SAL/...", /^MKT\/SAL\/\d{4}-\d{2}\/\d{3}$/.test(last.slip_no), last.slip_no);
  const { error: dbl } = await owner.rpc("finalise_salary", { p_staff: raviId, p_month: lastMonth });
  check("Slip: same month can't be finalised twice", Boolean(dbl));
  const { error: rpaid } = await owner.rpc("reopen_salary", { p_slip: last.id });
  check("Slip: a paid slip can't be reopened", Boolean(rpaid));
  const { data: edited } = await owner.from("salary_slips").update({ payable: 1 }).eq("id", last.id).select();
  const { data: still } = await owner.from("salary_slips").select("payable").eq("id", last.id).single();
  check("Slip: even the owner can't edit the numbers", (edited?.length ?? 0) === 0 && Number(still.payable) === Number(last.payable));

  // Neha: paid only per client (no fixed salary)
  const nehaP = await preview(nehaId);
  check("Neha this month: clients ₹4,000 + ₹2,500, bonus ₹2,000, overtime ₹250 = ₹8,750",
    Number(nehaP?.payable) === 8750 && line(nehaP.calc, "client").length === 2 && line(nehaP.calc, "fixed").length === 0, JSON.stringify(nehaP?.calc?.lines));

  // Auto overtime: owner marks Neha's gym shoot as a 11-hour day
  const { data: gymShoot } = await owner.from("shoots").select("id").eq("title", "SAMPLE Trainer intro videos").single();
  const { error: ms } = await owner.rpc("mark_as_shot", {
    p_shoot_id: gymShoot.id, p_footage_link: "https://drive.google.com/gym", p_actual_start: "08:00", p_actual_end: "19:00", p_what_was_shot: "Long day",
  });
  const { data: auto } = await owner.from("overtime").select("hours, amount, status, source").eq("shoot_id", gymShoot.id).eq("staff_id", nehaId);
  check("Auto overtime: 11 h shoot - 8 normal = 3 h x ₹250 = ₹750, waiting",
    !ms && auto?.length === 1 && Number(auto[0].hours) === 3 && Number(auto[0].amount) === 750 && auto[0].status === "waiting", ms?.message ?? JSON.stringify(auto));
  const { data: noPay } = await owner.from("shoot_pay").select("id").eq("shoot_id", gymShoot.id);
  check("No per-shoot pay for Neha (her rate is ₹0)", (noPay?.length ?? 0) === 0);

  // Ravi this month: approve things, then finalise with a smaller advance cut and an adjustment
  const { data: rOt } = await owner.from("overtime").select("id").eq("staff_id", raviId).eq("status", "waiting");
  for (const o of rOt ?? []) await owner.rpc("decide_item", { p_kind: "overtime", p_id: o.id, p_approve: true, p_amount: 350 });
  const { data: rEx } = await owner.from("shoot_expenses").select("id, amount").eq("added_by", raviId).is("approved", null);
  for (const e of rEx ?? []) await owner.rpc("decide_item", { p_kind: "expense", p_id: e.id, p_approve: true });
  const { data: rSp } = await owner.from("shoot_pay").select("id").eq("staff_id", raviId).eq("status", "waiting");
  for (const sp of rSp ?? []) await owner.rpc("decide_item", { p_kind: "shoot_pay", p_id: sp.id, p_approve: true });
  const { error: lv2 } = await owner.rpc("request_leave", { p_from: month, p_to: addDays(month, 2), p_staff: raviId, p_reason: "test" });
  check("Owner: adds leave for Ravi (approved straight away)", !lv2, lv2?.message);
  const { data: rn } = await ravi.from("notifications").select("message").ilike("message", "%approved%");
  check("Staff notified when something is approved", (rn?.length ?? 0) >= 1);

  // Client amount changed mid-month: only the newest amount counts
  const { data: chaiH } = await owner.from("client_handlers").select("client_id").eq("staff_id", raviId).single();
  const { data: newH } = await owner.from("client_handlers").insert({ staff_id: raviId, client_id: chaiH.client_id, monthly_amount: 3500, start_date: today }).select("id").single();
  const rp1 = await preview(raviId);
  check("Client pay: amount changed this month -> one line at the new ₹3,500",
    line(rp1.calc, "client").length === 1 && line(rp1.calc, "client")[0].amount === 3500, JSON.stringify(line(rp1.calc, "client")));
  await owner.from("client_handlers").delete().eq("id", newH.id);

  const rp = await preview(raviId);
  check(`Ravi: 3 days leave, 1 paid -> 2 days cut (₹15,000 ÷ ${daysThis} x 2)`,
    line(rp.calc, "leave")[0]?.amount === -Math.round((15000 / daysThis) * 2), JSON.stringify(line(rp.calc, "leave")));
  check("Ravi: approved overtime at the changed amount (₹350)", line(rp.calc, "overtime").some((l) => l.amount === 350));
  check("Ravi: approved expenses paid back", line(rp.calc, "expense").length >= 1);
  const adv = line(rp.calc, "advance")[0];
  check("Ravi: advance still owed ₹4,000, cut ₹2,000", adv?.outstanding === 4000 && adv?.amount === -2000, JSON.stringify(adv));

  const { error: tooMuch } = await owner.rpc("finalise_salary", { p_staff: raviId, p_month: month, p_advance_cuts: { [adv.ref]: 5000 } });
  check("Can't cut more advance than is owed", Boolean(tooMuch));
  const { error: neg } = await owner.rpc("finalise_salary", { p_staff: raviId, p_month: month, p_adjustment: -1000000, p_adjustment_note: "x" });
  check("Can't finalise a salary below ₹0", Boolean(neg));
  const { error: noNote } = await owner.rpc("finalise_salary", { p_staff: raviId, p_month: month, p_adjustment: 500 });
  check("Adjustment needs a reason", Boolean(noNote));

  const { data: slipId, error: fe } = await owner.rpc("finalise_salary", {
    p_staff: raviId, p_month: month, p_adjustment: 500, p_adjustment_note: "Test adjustment", p_advance_cuts: { [adv.ref]: 1000 },
  });
  const { data: slip } = await owner.from("salary_slips").select("*").eq("id", slipId ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
  check("Finalise: amount = draft + ₹1,000 less advance cut + ₹500 adjustment",
    !fe && Number(slip?.payable) === Number(rp.payable) + 1000 + 500, fe?.message ?? `${slip?.payable} vs ${rp.payable}`);
  const { data: rs2 } = await ravi.from("salary_slips").select("id");
  check("Ravi can now see 2 slips", rs2?.length === 2);
  const { data: rn2 } = await ravi.from("notifications").select("message").ilike("message", "%salary slip%");
  check("Ravi notified that the slip is ready", (rn2?.length ?? 0) >= 1);
  const { data: linked } = await owner.from("overtime").select("id, slip_id").eq("staff_id", raviId).eq("status", "approved").eq("slip_id", slipId);
  const { error: chg } = await owner.rpc("decide_item", { p_kind: "overtime", p_id: linked?.[0]?.id, p_approve: true, p_amount: 1 });
  check("Items on a finalised slip can't be changed", Boolean(chg));
  const after = await preview(raviId);
  check("Salary list shows the slip instead of a draft", after?.slip_id === slipId && after?.calc === null);

  const { error: ro } = await owner.rpc("reopen_salary", { p_slip: slipId });
  const { data: unl } = await owner.from("overtime").select("id").eq("staff_id", raviId).eq("slip_id", slipId);
  const back = await preview(raviId);
  check("Reopen: slip removed, items and advance back in the draft",
    !ro && (unl?.length ?? 0) === 0 && Number(back.payable) === Number(rp.payable) && line(back.calc, "advance")[0]?.outstanding === 4000, ro?.message ?? JSON.stringify(back?.calc?.lines));
}

// ---------- Phase 4: tasks, edits left, ideas, reminders ----------
{
  const { data: raviMe } = await ravi.auth.getUser();
  const raviId = raviMe.user.id;
  const taskId = async (title) => (await owner.from("tasks").select("id").eq("title", title).single()).data?.id;
  const festive = await taskId("SAMPLE Edit: Festive offer reel");
  const glowTask = await taskId("SAMPLE Glow Skin - before/after carousel");
  const posts = await taskId("SAMPLE Chai Point - Instagram posts for the week");

  // Staff see only their own tasks
  const { data: mine } = await ravi.from("my_tasks").select("id, title").ilike("title", "SAMPLE%");
  const { data: hisIds } = await owner.from("tasks").select("id").eq("editor_id", raviId).ilike("title", "SAMPLE%");
  check("Phase 4: Ravi sees only his own 2 sample tasks", mine?.length === 2 && hisIds?.length === 2 && mine.every((t) => hisIds.some((h) => h.id === t.id)), JSON.stringify(mine?.map((t) => t.title)));
  const { data: direct } = await ravi.from("tasks").select("id").eq("id", festive);
  check("Phase 4: Ravi can't read Neha's task from the tasks table", (direct?.length ?? 0) === 0);
  const { data: cm } = await ravi.from("task_comments").select("id").eq("task_id", festive);
  check("Phase 4: Ravi can't read comments on Neha's task", (cm?.length ?? 0) === 0);
  const { data: nehaCm } = await neha.from("task_comments").select("id").eq("task_id", festive);
  check("Phase 4: Neha reads comments on her own task", (nehaCm?.length ?? 0) === 1);

  // Staff moves own task; can't finish or send back
  const { error: mv1 } = await ravi.rpc("move_task", { p_task: posts, p_status: "in_progress" });
  const { error: mv2 } = await ravi.rpc("move_task", { p_task: posts, p_status: "in_review", p_note: "Scheduled, please check" });
  const { data: st } = await owner.from("tasks").select("status").eq("id", posts).single();
  check("Phase 4: Ravi moves his task to In progress, then In review", !mv1 && !mv2 && st?.status === "in_review", mv1?.message ?? mv2?.message);
  const { data: ownerNote } = await owner.from("notifications").select("message").ilike("message", "%sent \"SAMPLE Chai Point - Instagram posts%for review%");
  check("Phase 4: owner is told the task is ready for review", (ownerNote?.length ?? 0) >= 1);
  const { error: mvOther } = await ravi.rpc("move_task", { p_task: festive, p_status: "in_progress" });
  check("Phase 4: Ravi can't move Neha's task", Boolean(mvOther));
  const { error: mvDone } = await ravi.rpc("move_task", { p_task: posts, p_status: "done" });
  check("Phase 4: staff can't mark a task Done", Boolean(mvDone));
  const { error: cmpl } = await ravi.rpc("complete_task", { p_task: posts, p_reels: 0, p_videos: 0, p_photos: 0, p_posts: 3, p_final_link: null });
  check("Phase 4: staff can't approve a task as Done", Boolean(cmpl));
  const { error: sb } = await ravi.rpc("send_back_task", { p_task: posts, p_note: "nope" });
  check("Phase 4: staff can't send a task back", Boolean(sb));
  const { error: cOther } = await ravi.rpc("add_task_comment", { p_task: festive, p_body: "hi" });
  check("Phase 4: Ravi can't comment on Neha's task", Boolean(cOther));
  const { error: cOwn } = await ravi.rpc("add_task_comment", { p_task: posts, p_body: "SAMPLE posted all 3" });
  check("Phase 4: Ravi comments on his own task", !cOwn, cOwn?.message);

  // Edits left
  const summary = async (sbc) => (await sbc.rpc("client_edit_summary", { p_month: `${today.slice(0, 7)}-01` })).data ?? [];
  const chaiId = (await owner.from("clients").select("id").eq("business_name", "SAMPLE Chai Point Cafe").single()).data.id;
  const reels = (rows) => rows.find((r) => r.client_id === chaiId && r.kind === "reels");
  const before = reels(await summary(owner));
  check("Phase 4: Chai Point reels this month = 8 + 2 carried − 3 delivered = 7 left",
    before?.included === 8 && before?.carried_in === 2 && before?.delivered === 3 && before?.remaining === 7, JSON.stringify(before));
  const { error: done } = await owner.rpc("complete_task", { p_task: festive, p_reels: 2, p_videos: 0, p_photos: 0, p_posts: 0, p_final_link: "https://drive.google.com/sample-final-festive" });
  const after = reels(await summary(manager));
  check("Phase 4: approving 2 reels as Done leaves 5", !done && after?.delivered === 5 && after?.remaining === 5, done?.message ?? JSON.stringify(after));
  const { data: nehaNote } = await neha.from("notifications").select("message").ilike("message", "%Festive offer reel%");
  check("Phase 4: Neha is told her task was approved", (nehaNote?.length ?? 0) >= 1);
  check("Phase 4: staff can't see the edits summary", (await summary(ravi)).length === 0);
  const { error: reopen } = await owner.rpc("move_task", { p_task: festive, p_status: "in_review" });
  const back = reels(await summary(owner));
  check("Phase 4: reopening a Done task gives the edits back", !reopen && back?.remaining === 7, reopen?.message ?? JSON.stringify(back));
  const { data: r1 } = await owner.rpc("send_back_task", { p_task: glowTask, p_note: "SAMPLE Make the logo smaller" });
  const { data: g } = await owner.from("tasks").select("revision_count").eq("id", glowTask).single();
  check("Phase 4: Send back counts a revision", g?.revision_count === 4, JSON.stringify({ r1, g }));

  // Ideas
  const { data: ideas } = await ravi.from("ideas_view").select("id, title, status, added_by").ilike("title", "SAMPLE%");
  check("Phase 4: staff see the whole ideas bank (5)", ideas?.length === 5, String(ideas?.length));
  const { data: added, error: addErr } = await ravi.from("ideas").insert({ title: "SAMPLE test idea", format: "reel", status: "approved", client_id: chaiId }).select("id, status, added_by").single();
  check("Phase 4: staff idea is saved as New (can't self-approve)", !addErr && added?.status === "new" && added?.added_by === raviId, addErr?.message ?? JSON.stringify(added));
  const { error: upErr } = await ravi.from("ideas").update({ status: "approved" }).eq("id", added?.id);
  check("Phase 4: staff can't change an idea's status", Boolean(upErr));
  const nehaIdea = ideas?.find((i) => i.added_by !== raviId && i.status === "new");
  const { count: delOther } = await ravi.from("ideas").delete({ count: "exact" }).eq("id", nehaIdea?.id);
  check("Phase 4: staff can't remove someone else's idea", delOther === 0);
  const { error: mgrUp } = await manager.from("ideas").update({ status: "approved" }).eq("id", added?.id);
  const { count: delOwn } = await ravi.from("ideas").delete({ count: "exact" }).eq("id", added?.id);
  check("Phase 4: manager approves; then staff can't remove it", !mgrUp && delOwn === 0, mgrUp?.message);
  await owner.from("ideas").delete().eq("id", added?.id);

  // Reminders
  const { data: rr } = await ravi.from("reminders").select("message").ilike("message", "SAMPLE%");
  check("Phase 4: Ravi sees his own reminders only (2)", rr?.length === 2 && rr.every((r) => !r.message.includes("Glow")), JSON.stringify(rr));
  const nehaId = (await owner.from("profiles").select("id").eq("email", "neha.sample@marktr.test").single()).data.id;
  const { error: rForOther } = await ravi.from("reminders").insert({ message: "SAMPLE x", remind_at: new Date().toISOString(), for_user: nehaId });
  check("Phase 4: staff can't set reminders for others", Boolean(rForOther));
  const { error: rOwner } = await owner.from("reminders").insert({ message: "SAMPLE Check the edit", remind_at: new Date(Date.now() + 3600e3).toISOString(), for_user: nehaId, is_sample: true });
  const { data: nr } = await neha.from("reminders").select("id").eq("message", "SAMPLE Check the edit");
  check("Phase 4: owner sets a reminder for Neha and she sees it", !rOwner && nr?.length === 1, rOwner?.message);
  const { data: priv } = await ravi.from("reminders").select("id").eq("message", "SAMPLE Check the edit");
  check("Phase 4: Ravi can't see Neha's reminder", (priv?.length ?? 0) === 0);
}

// ---------- Shoot follows its editing tasks ----------
{
  const { data: mineToday } = await ravi.from("my_shoots").select("id").eq("status", "pending").eq("shoot_date", today).limit(1);
  const sid = mineToday?.[0]?.id;
  const { error: ms } = await ravi.rpc("mark_as_shot", {
    p_shoot_id: sid, p_footage_link: "https://drive.google.com/drive/folders/test-2",
    p_actual_start: "10:00", p_actual_end: "12:00", p_what_was_shot: "SAMPLE reels",
  });
  const shootStatus = async () => (await owner.from("shoots").select("status").eq("id", sid).single()).data?.status;
  const openTasks = async () => (await owner.from("tasks").select("id").eq("shoot_id", sid).neq("status", "done").order("created_at")).data ?? [];
  const tasks = await openTasks();
  check("Auto: marking Shot creates an editing task (edit pending)", !ms && tasks.length >= 1 && await shootStatus() === "shot", ms?.message);
  const { error: st } = await owner.rpc("move_task", { p_task: tasks[0].id, p_status: "in_progress" });
  check("Auto: starting the edit moves the shoot to Editing", !st && await shootStatus() === "editing", st?.message);
  const { data: extra } = await owner.from("tasks").insert({ title: "SAMPLE extra edit", shoot_id: sid, client_id: (await owner.from("shoots").select("client_id").eq("id", sid).single()).data.client_id, is_sample: true }).select("id").single();
  for (const t of tasks) await owner.rpc("complete_task", { p_task: t.id, p_reels: 1 });
  check("Auto: shoot stays in Editing while another task is still open", await shootStatus() === "editing");
  const { error: last } = await owner.rpc("complete_task", { p_task: extra.id, p_reels: 1 });
  check("Auto: all edits Done -> shoot Delivered (off Edits pending)", !last && await shootStatus() === "delivered", last?.message);
}

// ---------- Stranger signs up on their own ----------
{
  const stranger = createClient(URL, KEY, { auth: { persistSession: false } });
  const email = `stranger${Date.now()}@example.com`;
  const { data: su } = await stranger.auth.signUp({ email, password: "Stranger@12345", options: { data: { role: "manager" } } });
  if (su?.session) {
    const { data: people } = await stranger.from("profiles").select("email");
    check("Self sign-up: stranger cannot see the team list", (people ?? []).every((p) => p.email === email), JSON.stringify(people));
    const { data: sh } = await stranger.from("shoots").select("id");
    check("Self sign-up: stranger sees no shoots", (sh?.length ?? 0) === 0);
  } else {
    check("Self sign-up is switched off", true);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
