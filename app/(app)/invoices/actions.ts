"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireOwner } from "@/lib/auth";
import { friendlyDbError, num, text, type FormState } from "@/lib/forms";
import type { Database } from "@/lib/database.types";

type Mode = Database["public"]["Enums"]["payment_mode"];
export type InvoiceFormState = { error?: string };

export async function saveInvoiceAction(id: string | null, _p: InvoiceFormState, fd: FormData): Promise<InvoiceFormState> {
  await requireAdmin();
  let items: unknown;
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { error: "Couldn't read the bill lines. Please try again." };
  }
  const billMonth = text(fd, "bill_month");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_invoice", {
    p_id: (id ?? null) as unknown as string, // null = new bill
    p_client_id: text(fd, "client_id") ?? "",
    p_issue_date: text(fd, "issue_date") ?? "",
    p_due_date: text(fd, "due_date") ?? "",
    p_items: items as Database["public"]["Functions"]["save_invoice"]["Args"]["p_items"],
    p_discount: num(fd, "discount"),
    p_notes: text(fd, "notes") ?? undefined,
    p_bill_month: billMonth ? `${billMonth}-01` : undefined,
  });
  if (error) return { error: error.message.includes("uuid") ? "Please pick a client." : friendlyDbError(error) };
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  redirect(`/invoices/${data}`);
}

export async function recordPaymentAction(invoiceId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const amount = num(fd, "amount");
  if (!(amount > 0)) return { error: "Please enter the amount received." };
  const supabase = await createClient();
  const { data: inv } = await supabase.from("invoice_summary").select("balance").eq("id", invoiceId).single();
  if (inv && amount > Number(inv.balance) + 0.5) {
    return { error: `That's more than the balance (₹${Number(inv.balance).toLocaleString("en-IN")}). Please check the amount.` };
  }
  const { error } = await supabase.from("payments").insert({
    invoice_id: invoiceId,
    amount,
    paid_on: text(fd, "paid_on") ?? undefined,
    mode: (text(fd, "mode") ?? "upi") as Mode,
    reference: text(fd, "reference"),
    is_advance: fd.get("is_advance") === "on",
    notes: text(fd, "notes"),
    recorded_by: me.id,
  });
  if (error) return { error: friendlyDbError(error) };
  // Recording money on a draft means it has gone to the client.
  await supabase.from("invoices").update({ status: "sent" }).eq("id", invoiceId).eq("status", "draft");
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
  return { ok: "Payment recorded." };
}

export async function markSentAction(invoiceId: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("invoices").update({ status: "sent" }).eq("id", invoiceId).eq("status", "draft");
  revalidatePath(`/invoices/${invoiceId}`);
}

export async function cancelInvoiceAction(invoiceId: string) {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.from("invoices").update({ status: "cancelled" }).eq("id", invoiceId);
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
  if (error) redirect(`/invoices/${invoiceId}?error=${encodeURIComponent(friendlyDbError(error))}`);
}

export async function deletePaymentAction(invoiceId: string, paymentId: string) {
  await requireOwner();
  const supabase = await createClient();
  await supabase.from("payments").delete().eq("id", paymentId);
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
}
