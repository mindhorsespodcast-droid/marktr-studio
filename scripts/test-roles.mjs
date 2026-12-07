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
  const { data: mn } = await manager.from("notifications").select("id");
  check("Manager does not see the owner's notifications", (mn?.length ?? 0) === 0);

  const { data: t } = await owner.from("tasks").select("title, deadline, links").eq("shoot_id", raviToday.id);
  check("Editing task was created", t?.length === 1 && t[0].title.startsWith("Edit:"), JSON.stringify(t));

  const { data: exp } = await owner.from("shoot_expenses").select("amount, bill_photo_path").eq("shoot_id", raviToday.id);
  check("Expense with bill photo saved", exp?.length === 1 && Number(exp[0].amount) === 180);

  const { error: m1 } = await manager.from("shoots").update({ status: "editing" }).eq("id", raviToday.id);
  check("Manager: can move Shot -> Editing", !m1, m1?.message);

  const { error: m2 } = await manager.from("shoots").update({ status: "pending" }).eq("id", raviToday.id);
  check("Manager: CANNOT move it back to Pending", Boolean(m2));

  const { error: o1 } = await owner.from("shoots").update({ status: "pending" }).eq("id", raviToday.id);
  check("Owner: CAN move it back to Pending", !o1, o1?.message);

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
