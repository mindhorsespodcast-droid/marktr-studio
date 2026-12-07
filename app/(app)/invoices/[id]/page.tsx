import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, niceStamp, rupees, todayIST } from "@/lib/format";
import { PAYMENT_MODE_LABEL, reminderMessage, waLink, type PaymentState } from "@/lib/money";
import { PageHeader } from "@/components/PageHeader";
import { PaymentBadge } from "@/components/PaymentBadge";
import { Pill } from "@/components/StatusBadge";
import { FormError } from "@/components/FormMessage";
import { btnDanger, btnPrimary, btnSecondary, card, eyebrow, h2, td, th } from "@/components/ui";
import { PaymentForm } from "./PaymentForm";
import { cancelInvoiceAction, deletePaymentAction, markSentAction, recordPaymentAction } from "../actions";

export const metadata = { title: "Bill" };

export default async function InvoicePage({ params, searchParams }: PageProps<"/invoices/[id]">) {
  await requireAdmin();
  const me = await getMe();
  const { id } = await params;
  const { error: err } = await searchParams;
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: inv }, { data: items }, { data: payments }, { data: settings }] = await Promise.all([
    supabase.from("invoice_summary").select("*").eq("id", id).maybeSingle(),
    supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position"),
    supabase.from("payments").select("*, profiles:recorded_by(full_name)").eq("invoice_id", id).order("paid_on"),
    supabase.from("agency_settings").select("business_name, upi_id").eq("id", 1).single(),
  ]);
  if (!inv) notFound();
  const state = inv.payment_state as PaymentState;
  const open = state !== "cancelled" && Number(inv.balance) > 0;
  const wa = open
    ? waLink(inv.whatsapp ?? inv.client_phone, reminderMessage({
        contact: inv.contact_person, client: inv.client_name, invoiceNo: inv.invoice_no, issueDate: inv.issue_date,
        dueDate: inv.due_date, balance: Number(inv.balance), upi: settings?.upi_id ?? null,
        agency: settings?.business_name ?? "Marktr", overdue: state === "overdue",
      }))
    : null;

  return (
    <>
      <PageHeader kicker={`Bill · ${niceDate(inv.issue_date)}`} title={inv.invoice_no}
        actions={<>
          <Link href={`/print/invoice/${id}`} target="_blank" className={btnPrimary}>Print / PDF <span aria-hidden>↗</span></Link>
          {state !== "cancelled" && <Link href={`/invoices/${id}/edit`} className={btnSecondary}>Edit</Link>}
        </>} />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <PaymentBadge state={state} />
        {inv.status === "sent" && state !== "paid" && <Pill>Sent</Pill>}
        {inv.is_sample && <Pill>Sample data</Pill>}
      </div>
      <FormError message={typeof err === "string" ? err : undefined} />

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
          <div className="mb-5 flex flex-wrap justify-between gap-4">
            <div>
              <p className={eyebrow}>Bill to</p>
              <Link href={`/clients/${inv.client_id}`} className="mt-1 block text-xl font-extrabold hover:underline">{inv.client_name}</Link>
              {inv.contact_person && <p className="text-sm text-muted">{inv.contact_person}</p>}
            </div>
            <div className="text-sm sm:text-right">
              <p><span className="text-muted">Due:</span> {niceDate(inv.due_date)}</p>
              {inv.bill_month && <p><span className="text-muted">For:</span> {new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${inv.bill_month}T00:00:00Z`))}</p>}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead className="border-b border-line"><tr><th className={th}>Item</th><th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Rate</th><th className={`${th} text-right`}>Amount</th></tr></thead>
              <tbody className="divide-y divide-line">
                {(items ?? []).map((it) => (
                  <tr key={it.id}><td className={td}>{it.description}{it.sac && <span className="block text-xs text-muted">SAC {it.sac}</span>}</td><td className={`${td} text-right`}>{Number(it.quantity)}</td><td className={`${td} text-right`}>{rupees(it.rate)}</td><td className={`${td} text-right`}>{rupees(it.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{rupees(inv.subtotal)}</dd></div>
            {Number(inv.discount) > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>− {rupees(inv.discount)}</dd></div>}
            {Number(inv.tax_amount) > 0 && <div className="flex justify-between"><dt className="text-muted">{inv.tax_type === "igst" ? "IGST" : "CGST + SGST"} {Number(inv.tax_rate)}%</dt><dd>{rupees(inv.tax_amount)}</dd></div>}
            <div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold"><dt>Total</dt><dd>{rupees(inv.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Received</dt><dd>{rupees(inv.paid)}</dd></div>
            <div className={`flex justify-between text-lg font-extrabold ${state === "overdue" ? "text-overdue" : open ? "text-pending" : ""}`}><dt>Balance</dt><dd>{state === "cancelled" ? "—" : rupees(inv.balance)}</dd></div>
          </dl>
          {inv.notes && <p className="mt-4 border-t border-line pt-4 text-sm text-muted">{inv.notes}</p>}
        </section>

        <section className="space-y-4">
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className={`${btnPrimary} w-full`}>Send WhatsApp reminder <span aria-hidden>↗</span></a>
          ) : open ? (
            <p className={`${card} p-4 text-sm text-muted`}>Add the client&apos;s WhatsApp or phone number on their client page to send a reminder.</p>
          ) : null}
          {inv.status === "draft" && (
            <form action={markSentAction.bind(null, id)}><button className={`${btnSecondary} w-full`}>Mark as sent to client</button></form>
          )}
          {me.role === "owner" && state !== "cancelled" && (
            <form action={cancelInvoiceAction.bind(null, id)}>
              <button className={`${btnDanger} w-full`}>Cancel bill</button>
              <p className="mt-2 text-xs text-muted">Owner only. The number {inv.invoice_no} stays used and is never given to another bill.</p>
            </form>
          )}
        </section>
      </div>

      <section className={`${card} mt-6 p-5 sm:p-6`}>
        <h2 className={`${h2} mb-4`}>Payments received</h2>
        <ul className="mb-6 divide-y divide-line">
          {(payments ?? []).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span>
                <span className="font-bold">{rupees(p.amount)}</span> · {PAYMENT_MODE_LABEL[p.mode]} · {niceDate(p.paid_on, { weekday: false })}
                {p.is_advance && <> · <Pill>Advance</Pill></>}
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <span className="block text-xs text-muted">{p.reference ? `Ref ${p.reference} · ` : ""}recorded by {(p.profiles as any)?.full_name ?? "—"} on {niceStamp(p.created_at)}</span>
              </span>
              {me.role === "owner" && (
                <form action={deletePaymentAction.bind(null, id, p.id)}><button className="min-h-11 text-sm text-muted underline hover:text-overdue">Delete (wrong entry)</button></form>
              )}
            </li>
          ))}
          {(!payments || payments.length === 0) && <li className="py-3 text-sm text-muted">No payments yet.</li>}
        </ul>
        {open && <PaymentForm action={recordPaymentAction.bind(null, id)} balance={Number(inv.balance)} today={today} />}
      </section>
    </>
  );
}
