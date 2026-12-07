"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormAction } from "@/components/useFormAction";
import type { InvoiceFormState } from "./actions";
import type { BillClient, BillSettings } from "./options";
import { addDays, rupees } from "@/lib/format";
import { rupeesInWords } from "@/lib/money";
import { btnSecondary, card, h2, input, label } from "@/components/ui";
import { FormError } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

type Line = { key: number; description: string; sac: string; quantity: string; rate: string };
export type InvoiceValues = {
  id?: string; client_id?: string; issue_date: string; due_date?: string; bill_month?: string | null;
  discount?: number; notes?: string | null; items?: { description: string; sac: string | null; quantity: number; rate: number }[];
};

const monthName = (m: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

export function InvoiceForm({
  action, clients, settings, values,
}: {
  action: (p: InvoiceFormState, fd: FormData) => Promise<InvoiceFormState>;
  clients: BillClient[]; settings: BillSettings; values: InvoiceValues;
}) {
  const { state, onSubmit, pending } = useFormAction(action, {} as InvoiceFormState);
  const [clientId, setClientId] = useState(values.client_id ?? "");
  const [issue, setIssue] = useState(values.issue_date);
  const [due, setDue] = useState(values.due_date ?? addDays(values.issue_date, settings.payment_terms_days));
  const [month, setMonth] = useState(values.bill_month?.slice(0, 7) ?? values.issue_date.slice(0, 7));
  const [discount, setDiscount] = useState(String(values.discount ?? ""));
  const [lines, setLines] = useState<Line[]>(
    values.items?.length
      ? values.items.map((it, i) => ({ key: i, description: it.description, sac: it.sac ?? "", quantity: String(it.quantity), rate: String(it.rate) }))
      : [],
  );
  const client = clients.find((c) => c.id === clientId);

  const subtotal = useMemo(() => lines.reduce((a, l) => a + (Number(l.quantity) || 0) * (Number(l.rate) || 0), 0), [lines]);
  const disc = Number(discount) || 0;
  const taxable = Math.max(subtotal - disc, 0);
  const interState = Boolean(client?.state && settings.state && client.state.toLowerCase() !== settings.state.toLowerCase());
  const tax = settings.gst_registered ? Math.round(taxable * settings.gst_rate) / 100 : 0;
  const total = Math.round(taxable + tax);

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const addLine = (l?: Partial<Line>) =>
    setLines((ls) => [...ls, { key: Date.now() + ls.length, description: "", sac: settings.default_sac ?? "", quantity: "1", rate: "", ...l }]);

  function addPackage() {
    if (!client?.package_name) return;
    addLine({ description: `${client.package_name} package - ${monthName(month)}`, rate: String(client.package_price ?? 0) });
  }

  const items = lines
    .filter((l) => l.description.trim() || l.rate)
    .map((l) => ({ description: l.description, sac: l.sac, quantity: Number(l.quantity) || 1, rate: Number(l.rate) }));

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <input type="hidden" name="items" value={JSON.stringify(items)} />

      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Bill to</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="client_id" className={label}>Client *</label>
            <select id="client_id" name="client_id" required value={clientId} onChange={(e) => setClientId(e.target.value)} className={input}>
              <option value="" disabled>Select client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
            </select>
            {client && <p className="mt-2 text-sm text-muted">{client.package_name ? `Current package: ${client.package_name} · ${rupees(client.package_price)}/month` : "No current package"}</p>}
          </div>
          <div>
            <label htmlFor="issue_date" className={label}>Bill date *</label>
            <input id="issue_date" name="issue_date" type="date" required value={issue}
              onChange={(e) => { setIssue(e.target.value); if (e.target.value) setDue(addDays(e.target.value, settings.payment_terms_days)); }} className={input} />
          </div>
          <div>
            <label htmlFor="due_date" className={label}>Due date *</label>
            <input id="due_date" name="due_date" type="date" required value={due} min={issue} onChange={(e) => setDue(e.target.value)} className={input} />
          </div>
          <div>
            <label htmlFor="bill_month" className={label}>Bill is for month</label>
            <input id="bill_month" name="bill_month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={input} />
          </div>
        </div>
      </section>

      <section className={`${card} space-y-4 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={h2}>Items</h2>
          {client?.package_name && (
            <button type="button" onClick={addPackage} className={btnSecondary}>+ Add {client.package_name} package</button>
          )}
        </div>
        {lines.length === 0 && <p className="text-sm text-muted">Add the monthly package, or any line: extra reels, ad shoot, travel...</p>}
        {lines.map((l, i) => {
          const amount = (Number(l.quantity) || 0) * (Number(l.rate) || 0);
          return (
            <fieldset key={l.key} className="grid grid-cols-6 gap-3 rounded-md border border-line p-4 sm:grid-cols-12 sm:items-end">
              <legend className="sr-only">Line {i + 1}</legend>
              <div className="col-span-6 sm:col-span-5">
                <label htmlFor={`d${l.key}`} className={label}>Description</label>
                <input id={`d${l.key}`} value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} className={input} />
              </div>
              {settings.gst_registered && (
                <div className="col-span-2 sm:col-span-2">
                  <label htmlFor={`s${l.key}`} className={label}>SAC</label>
                  <input id={`s${l.key}`} value={l.sac} onChange={(e) => update(l.key, { sac: e.target.value })} className={input} />
                </div>
              )}
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor={`q${l.key}`} className={label}>Qty</label>
                <input id={`q${l.key}`} value={l.quantity} inputMode="decimal" onChange={(e) => update(l.key, { quantity: e.target.value })} className={input} />
              </div>
              <div className={`col-span-4 ${settings.gst_registered ? "sm:col-span-2" : "sm:col-span-3"}`}>
                <label htmlFor={`r${l.key}`} className={label}>Rate (₹)</label>
                <input id={`r${l.key}`} value={l.rate} inputMode="decimal" onChange={(e) => update(l.key, { rate: e.target.value })} className={input} />
              </div>
              <div className="col-span-6 flex items-center justify-between gap-2 sm:col-span-2 sm:block sm:text-right">
                <p className="text-sm font-bold sm:mb-2">{rupees(amount)}</p>
                <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="min-h-11 text-sm text-muted underline">Remove</button>
              </div>
            </fieldset>
          );
        })}
        <button type="button" onClick={() => addLine()} className={btnSecondary}>+ Add line</button>
      </section>

      <section className={`${card} grid gap-6 p-5 sm:grid-cols-2 sm:p-6`}>
        <div className="space-y-5">
          <div>
            <label htmlFor="discount" className={label}>Discount (₹)</label>
            <input id="discount" name="discount" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className={input} />
          </div>
          <div>
            <label htmlFor="notes" className={label}>Note on the bill</label>
            <textarea id="notes" name="notes" rows={3} defaultValue={values.notes ?? ""} placeholder="e.g. Advance received on booking" className={input} />
          </div>
        </div>
        <dl className="space-y-2 self-end text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{rupees(subtotal)}</dd></div>
          {disc > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>− {rupees(disc)}</dd></div>}
          {settings.gst_registered ? (
            interState
              ? <div className="flex justify-between"><dt className="text-muted">IGST {settings.gst_rate}%</dt><dd>{rupees(tax)}</dd></div>
              : <>
                  <div className="flex justify-between"><dt className="text-muted">CGST {settings.gst_rate / 2}%</dt><dd>{rupees(tax / 2)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">SGST {settings.gst_rate / 2}%</dt><dd>{rupees(tax / 2)}</dd></div>
                </>
          ) : <p className="text-xs text-muted">No GST (Marktr is not GST-registered. Change in Settings.)</p>}
          <div className="flex justify-between border-t border-line pt-3 text-2xl font-extrabold"><dt>Total</dt><dd>{rupees(total)}</dd></div>
          <p className="text-right text-xs text-muted">{rupeesInWords(total)}</p>
        </dl>
      </section>

      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending}>{values.id ? "Save bill" : "Create bill"}</SubmitButton>
        <Link href={values.id ? `/invoices/${values.id}` : "/invoices"} className={btnSecondary}>Cancel</Link>
      </div>
    </form>
  );
}
