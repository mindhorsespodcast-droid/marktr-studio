"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, num, text, type FormState } from "@/lib/forms";
import type { Database } from "@/lib/database.types";

type Mode = Database["public"]["Enums"]["payment_mode"];
const MODES = ["upi", "cash", "bank_transfer", "cheque", "card", "other"];
const isDate = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isMonth = (v: string | null): v is string => !!v && /^\d{4}-\d{2}$/.test(v);

function refresh() {
  revalidatePath("/", "layout"); // menu badges, salaries, approvals, my pay
}

// ---------- Approvals ----------
export type DecideKind = "shoot_pay" | "overtime" | "expense" | "leave";

export async function decideAction(kind: DecideKind, id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const approve = fd.get("decision") === "approve";
  const raw = text(fd, "amount");
  const amount = raw === null ? null : num(fd, "amount", NaN);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return { error: "Please enter a valid amount." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_item", {
    p_kind: kind, p_id: id, p_approve: approve, ...(amount !== null ? { p_amount: amount } : {}),
  });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: approve ? "Approved." : "Marked not approved." };
}

export async function approveAllAction() {
  await requireOwner();
  const supabase = await createClient();
  const [{ data: sp }, { data: ot }, { data: ex }, { data: lv }] = await Promise.all([
    supabase.from("shoot_pay").select("id").eq("status", "waiting"),
    supabase.from("overtime").select("id").eq("status", "waiting"),
    supabase.from("shoot_expenses").select("id").is("approved", null),
    supabase.from("leaves").select("id").eq("status", "requested"),
  ]);
  const jobs: [DecideKind, string][] = [
    ...(sp ?? []).map((r) => ["shoot_pay", r.id] as [DecideKind, string]),
    ...(ot ?? []).map((r) => ["overtime", r.id] as [DecideKind, string]),
    ...(ex ?? []).map((r) => ["expense", r.id] as [DecideKind, string]),
    ...(lv ?? []).map((r) => ["leave", r.id] as [DecideKind, string]),
  ];
  for (const [p_kind, p_id] of jobs) await supabase.rpc("decide_item", { p_kind, p_id, p_approve: true });
  refresh();
}

// ---------- Salary slips ----------
export async function finaliseAction(staffId: string, month: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  if (!isMonth(month)) return { error: "Pick a month." };
  const sign = fd.get("adj_sign") === "minus" ? -1 : 1;
  const adjustment = sign * Math.abs(num(fd, "adjustment"));
  const cuts: Record<string, number> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("cut_")) {
      const amt = Number(String(v).replace(/[,₹\s]/g, "") || 0);
      if (!Number.isFinite(amt) || amt < 0) return { error: "Please enter a valid advance cut." };
      cuts[k.slice(4)] = amt;
    }
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("finalise_salary", {
    p_staff: staffId, p_month: `${month}-01`, p_adjustment: adjustment,
    p_adjustment_note: text(fd, "adjustment_note") ?? undefined, p_advance_cuts: cuts,
  });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  redirect(`/salaries/${staffId}?m=${month}`);
}

export async function finaliseAllAction(month: string) {
  await requireOwner();
  if (!isMonth(month)) return;
  const supabase = await createClient();
  const { data } = await supabase.rpc("salary_preview", { p_month: `${month}-01` });
  for (const r of data ?? []) {
    if (!r.slip_id) await supabase.rpc("finalise_salary", { p_staff: r.staff_id, p_month: `${month}-01` });
  }
  refresh();
}

export async function reopenAction(slipId: string, staffId: string, month: string): Promise<FormState> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_salary", { p_slip: slipId });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  redirect(`/salaries/${staffId}?m=${month}`);
}

export async function markPaidAction(slipId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const mode = String(fd.get("mode") ?? "upi");
  const paidOn = text(fd, "paid_on");
  if (!MODES.includes(mode)) return { error: "Pick how it was paid." };
  if (!isDate(paidOn)) return { error: "Pick the date it was paid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_salary_paid", {
    p_slip: slipId, p_paid: true, p_paid_on: paidOn, p_mode: mode as Mode, p_ref: text(fd, "ref") ?? undefined,
  });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Marked as paid." };
}

export async function markUnpaidAction(slipId: string) {
  await requireOwner();
  const supabase = await createClient();
  await supabase.rpc("set_salary_paid", { p_slip: slipId, p_paid: false });
  refresh();
}

// ---------- Person's pay page ----------
export async function savePayDetailsAction(staffId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const row = {
    staff_id: staffId,
    fixed_salary: num(fd, "fixed_salary"),
    per_shoot_rate: num(fd, "per_shoot_rate"),
    overtime_rate: num(fd, "overtime_rate"),
    normal_shoot_hours: num(fd, "normal_shoot_hours", 8),
    paid_leaves_per_month: num(fd, "paid_leaves_per_month"),
    joining_date: text(fd, "joining_date"),
    pay_upi: text(fd, "pay_upi"),
    bank_name: text(fd, "bank_name"),
    account_number: text(fd, "account_number"),
    ifsc: text(fd, "ifsc")?.toUpperCase() ?? null,
    pan: text(fd, "pan")?.toUpperCase() ?? null,
    notes: text(fd, "notes"),
  };
  if ([row.fixed_salary, row.per_shoot_rate, row.overtime_rate, row.paid_leaves_per_month].some((v) => v < 0)) {
    return { error: "Amounts can't be negative." };
  }
  if (row.normal_shoot_hours <= 0 || row.normal_shoot_hours > 24) return { error: "Normal shoot hours should be between 1 and 24." };
  const supabase = await createClient();
  const { error } = await supabase.from("staff_pay").upsert(row);
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Pay details saved." };
}

export async function addClientHandlerAction(staffId: string | null, clientId: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const staff_id = staffId ?? text(fd, "staff_id");
  const client_id = clientId ?? text(fd, "client_id");
  const start = text(fd, "start_date");
  const amount = num(fd, "monthly_amount", NaN);
  if (!staff_id) return { error: "Pick a person." };
  if (!client_id) return { error: "Pick a client." };
  if (!Number.isFinite(amount) || amount < 0) return { error: "Enter the monthly amount for this client (₹)." };
  if (!isDate(start)) return { error: "Pick the start date." };
  const supabase = await createClient();
  const { data: open } = await supabase.from("client_handlers").select("id")
    .eq("staff_id", staff_id).eq("client_id", client_id).is("end_date", null).limit(1);
  if (open?.length) return { error: "This person already handles this client. End the old one first to change the amount." };
  const { error } = await supabase.from("client_handlers").insert({
    staff_id, client_id, monthly_amount: amount, start_date: start, notes: text(fd, "notes"),
  });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Saved." };
}

export async function endClientHandlerAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const end = text(fd, "end_date");
  if (!isDate(end)) return { error: "Pick the last date." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_handlers").update({ end_date: end }).eq("id", id);
  if (error) return { error: error.message.includes("check") ? "The end date can't be before the start date." : friendlyDbError(error) };
  refresh();
  return { ok: "Ended." };
}

export async function deleteClientHandlerAction(id: string) {
  await requireOwner();
  const supabase = await createClient();
  await supabase.from("client_handlers").delete().eq("id", id);
  refresh();
}

export async function addAdvanceAction(staffId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const amount = num(fd, "amount", NaN);
  const cut = text(fd, "monthly_cut") ? num(fd, "monthly_cut", NaN) : null;
  const given = text(fd, "given_on");
  const mode = String(fd.get("mode") ?? "upi");
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter the advance amount." };
  if (cut !== null && (!Number.isFinite(cut) || cut <= 0)) return { error: "The monthly cut should be more than ₹0, or leave it empty to cut it all next slip." };
  if (!isDate(given)) return { error: "Pick the date it was given." };
  if (!MODES.includes(mode)) return { error: "Pick how it was given." };
  const supabase = await createClient();
  const { error } = await supabase.from("advances").insert({
    staff_id: staffId, amount, monthly_cut: cut, given_on: given, mode: mode as Mode, note: text(fd, "note"),
  });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Advance saved." };
}

export async function deleteAdvanceAction(id: string): Promise<FormState> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.from("advances").delete().eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return {};
}

export async function addBonusAction(staffId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const amount = num(fd, "amount", NaN);
  const month = text(fd, "month");
  const reason = text(fd, "reason");
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter the bonus amount." };
  if (!isMonth(month)) return { error: "Pick the month." };
  if (!reason) return { error: "Write a reason (it prints on the slip)." };
  const supabase = await createClient();
  const { error } = await supabase.from("bonuses").insert({ staff_id: staffId, amount, month: `${month}-01`, reason });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Bonus saved." };
}

export async function deleteBonusAction(id: string): Promise<FormState> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.from("bonuses").delete().eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return {};
}

export async function addLeaveForAction(staffId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const from = text(fd, "from_date");
  const to = text(fd, "to_date") ?? from;
  if (!isDate(from) || !isDate(to)) return { error: "Pick the leave dates." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_leave", {
    p_from: from, p_to: to, p_half_day: fd.get("half_day") === "on", p_reason: text(fd, "reason") ?? undefined, p_staff: staffId,
  });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Leave added." };
}

export async function deleteLeaveAction(id: string): Promise<FormState> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.from("leaves").delete().eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return {};
}
