import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { InvoiceForm } from "../../InvoiceForm";
import { saveInvoiceAction } from "../../actions";
import { billOptions } from "../../options";

export const metadata = { title: "Edit bill" };

export default async function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: inv } = await supabase.from("invoices").select("*, invoice_items(description, sac, quantity, rate, position)").eq("id", id).maybeSingle();
  if (!inv) notFound();
  if (inv.status === "cancelled") redirect(`/invoices/${id}`);
  const { clients, settings } = await billOptions();
  // A client who has since become inactive should still be selectable on their own bill
  if (!clients.some((c) => c.id === inv.client_id)) {
    const { data: c } = await supabase.from("clients").select("id, business_name, state").eq("id", inv.client_id).single();
    if (c) clients.push({ ...c, package_name: null, package_price: null });
  }
  return (
    <>
      <PageHeader kicker="Edit bill" title={inv.invoice_no} />
      <InvoiceForm action={saveInvoiceAction.bind(null, id)} clients={clients} settings={settings}
        values={{
          id, client_id: inv.client_id, issue_date: inv.issue_date, due_date: inv.due_date, bill_month: inv.bill_month,
          discount: Number(inv.discount), notes: inv.notes,
          items: [...inv.invoice_items].sort((a, b) => a.position - b.position).map((it) => ({ ...it, quantity: Number(it.quantity), rate: Number(it.rate) })),
        }} />
    </>
  );
}
