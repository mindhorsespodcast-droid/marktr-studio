import Image from "next/image";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, rupees } from "@/lib/format";
import { rupeesInWords } from "@/lib/money";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Print bill" };

// A clean white A4 bill in Marktr style. Use the browser's Print -> "Save as PDF".
export default async function PrintInvoicePage({ params }: PageProps<"/print/invoice/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: inv }, { data: items }, { data: s }, { data: client }] = await Promise.all([
    supabase.from("invoice_summary").select("*").eq("id", id).maybeSingle(),
    supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position"),
    supabase.from("agency_settings").select("*").eq("id", 1).single(),
    supabase.from("invoices").select("clients(business_name, contact_person, address, city, state, gst_number, phone, email)").eq("id", id).maybeSingle(),
  ]);
  if (!inv || !s) notFound();
  const c = client?.clients;
  const cancelled = inv.payment_state === "cancelled";
  const balance = Number(inv.balance);
  const upiQr = s.upi_id && balance > 0 && !cancelled
    ? await QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(s.upi_id)}&pn=${encodeURIComponent(s.business_name)}&am=${balance.toFixed(2)}&cu=INR&tn=${encodeURIComponent(inv.invoice_no)}`, { margin: 1, width: 240 })
    : null;
  const hasSac = (items ?? []).some((i) => i.sac);
  const lbl = "text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500";

  return (
    <div className="min-h-dvh bg-neutral-200 py-6 text-black print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] justify-end gap-3 px-4"><PrintButton /></div>
      <article className="relative mx-auto w-full max-w-[210mm] bg-white p-8 shadow-xl sm:p-12 print:max-w-none print:p-0 print:shadow-none">
        {cancelled && <p className="absolute right-10 top-40 rotate-[-12deg] border-4 border-red-600 px-4 py-1 text-3xl font-black uppercase text-red-600 opacity-70">Cancelled</p>}

        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-black pb-6">
          <div>
            <Image src="/logo-print.png" alt={s.business_name} width={194} height={42} unoptimized />
            <div className="mt-4 text-xs leading-relaxed text-neutral-700">
              {[s.address, [s.city, s.state].filter(Boolean).join(", ")].filter(Boolean).map((l) => <p key={l}>{l}</p>)}
              {(s.phone || s.email) && <p>{[s.phone, s.email].filter(Boolean).join(" · ")}</p>}
              {s.website && <p>{s.website}</p>}
              {s.gst_registered && s.gst_number && <p className="font-semibold text-black">GSTIN: {s.gst_number}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-4xl font-black uppercase tracking-tight">{s.gst_registered ? "Tax Invoice" : "Invoice"}</p>
            <p className="mt-2 text-sm font-bold">{inv.invoice_no}</p>
            <p className="text-xs text-neutral-600">Date: {niceDate(inv.issue_date, { weekday: false })}</p>
            <p className="text-xs text-neutral-600">Due: {niceDate(inv.due_date, { weekday: false })}</p>
          </div>
        </header>

        <section className="grid gap-6 py-6 sm:grid-cols-2">
          <div>
            <p className={lbl}>Bill to</p>
            <p className="mt-1 text-lg font-extrabold">{c?.business_name ?? inv.client_name}</p>
            <div className="text-xs leading-relaxed text-neutral-700">
              {c?.contact_person && <p>{c.contact_person}</p>}
              {c?.address && <p>{c.address}</p>}
              {(c?.city || c?.state) && <p>{[c?.city, c?.state].filter(Boolean).join(", ")}</p>}
              {c?.phone && <p>{c.phone}</p>}
              {c?.gst_number && <p className="font-semibold text-black">GSTIN: {c.gst_number}</p>}
            </div>
          </div>
          {inv.bill_month && (
            <div className="sm:text-right">
              <p className={lbl}>For the month of</p>
              <p className="mt-1 font-bold">{new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${inv.bill_month}T00:00:00Z`))}</p>
            </div>
          )}
        </section>

        <table className="w-full text-sm">
          <thead>
            <tr className="bg-black text-left text-[10px] uppercase tracking-[0.16em] text-white print:[print-color-adjust:exact]">
              <th className="px-3 py-2">#</th><th className="px-3 py-2">Description</th>{hasSac && <th className="px-3 py-2">SAC</th>}
              <th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Rate</th><th className="px-3 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map((it, i) => (
              <tr key={it.id} className="border-b border-neutral-200">
                <td className="px-3 py-3 text-neutral-500">{i + 1}</td><td className="px-3 py-3">{it.description}</td>{hasSac && <td className="px-3 py-3">{it.sac}</td>}
                <td className="px-3 py-3 text-right">{Number(it.quantity)}</td><td className="px-3 py-3 text-right">{rupees(it.rate)}</td><td className="px-3 py-3 text-right font-semibold">{rupees(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="mt-6 flex flex-wrap justify-between gap-8">
          <div className="max-w-sm text-xs leading-relaxed text-neutral-700">
            <p className={lbl}>Amount in words</p>
            <p className="mt-1 font-semibold text-black">{rupeesInWords(Number(inv.total))}</p>
            {inv.notes && <><p className={`${lbl} mt-4`}>Note</p><p className="mt-1">{inv.notes}</p></>}
          </div>
          <dl className="ml-auto w-full max-w-64 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-neutral-600">Subtotal</dt><dd>{rupees(inv.subtotal)}</dd></div>
            {Number(inv.discount) > 0 && <div className="flex justify-between"><dt className="text-neutral-600">Discount</dt><dd>− {rupees(inv.discount)}</dd></div>}
            {inv.tax_type === "cgst_sgst" && <>
              <div className="flex justify-between"><dt className="text-neutral-600">CGST {Number(inv.tax_rate) / 2}%</dt><dd>{rupees(Number(inv.tax_amount) / 2)}</dd></div>
              <div className="flex justify-between"><dt className="text-neutral-600">SGST {Number(inv.tax_rate) / 2}%</dt><dd>{rupees(Number(inv.tax_amount) / 2)}</dd></div>
            </>}
            {inv.tax_type === "igst" && <div className="flex justify-between"><dt className="text-neutral-600">IGST {Number(inv.tax_rate)}%</dt><dd>{rupees(inv.tax_amount)}</dd></div>}
            <div className="flex justify-between border-t-2 border-black pt-2 text-xl font-black"><dt>Total</dt><dd>{rupees(inv.total)}</dd></div>
            {Number(inv.paid) > 0 && <>
              <div className="flex justify-between"><dt className="text-neutral-600">Received</dt><dd>− {rupees(inv.paid)}</dd></div>
              <div className="flex justify-between font-bold"><dt>Balance due</dt><dd>{rupees(inv.balance)}</dd></div>
            </>}
          </dl>
        </section>

        {(s.bank_name || s.upi_id) && (
          <section className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-neutral-300 pt-6 text-xs leading-relaxed">
            <div>
              <p className={lbl}>Pay to</p>
              {s.account_name && <p className="mt-1">Account name: <b>{s.account_name}</b></p>}
              {s.bank_name && <p>Bank: {s.bank_name}</p>}
              {s.account_number && <p>A/c no: {s.account_number}</p>}
              {s.ifsc && <p>IFSC: {s.ifsc}</p>}
              {s.upi_id && <p>UPI: <b>{s.upi_id}</b></p>}
            </div>
            {upiQr && (
              <div className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={upiQr} alt={`UPI QR code to pay ${rupees(balance)}`} width={110} height={110} />
                <p className="mt-1 text-[10px] text-neutral-500">Scan to pay {rupees(balance)}</p>
              </div>
            )}
          </section>
        )}

        <footer className="mt-10 flex flex-wrap items-end justify-between gap-4 border-t-2 border-black pt-4 text-[10px] uppercase tracking-[0.2em] text-neutral-500">
          <span>{s.bill_footer}</span>
          <span>{s.tagline}</span>
        </footer>
        {!s.gst_registered && <p className="mt-2 text-[10px] text-neutral-500">Supplier not registered under GST. No GST charged.</p>}
      </article>
    </div>
  );
}
