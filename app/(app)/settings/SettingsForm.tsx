"use client";
import { useState } from "react";
import { useFormAction } from "@/components/useFormAction";
import type { FormState } from "@/lib/forms";
import { INDIAN_STATES } from "@/lib/india";
import { card, h2, input, label } from "@/components/ui";
import { FormError, Notice } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import type { Database } from "@/lib/database.types";

type S = Database["public"]["Tables"]["agency_settings"]["Row"];

export function SettingsForm({ action, s }: { action: (p: FormState, fd: FormData) => Promise<FormState>; s: S }) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  const [gst, setGst] = useState(s.gst_registered);
  const f = (name: keyof S, title: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={name} className={label}>{title}</label>
      <input id={name} name={name} defaultValue={(s[name] as string | number | null) ?? ""} className={input} {...extra} />
    </div>
  );
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Business (printed on bills)</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {f("business_name", "Business name")}
          {f("tagline", "Tagline")}
          <div className="sm:col-span-2">{f("address", "Address")}</div>
          {f("city", "City")}
          <div>
            <label htmlFor="state" className={label}>State</label>
            <select id="state" name="state" defaultValue={s.state ?? ""} className={input}>
              <option value="">Select state</option>
              {INDIAN_STATES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          {f("phone", "Phone", { type: "tel" })}
          {f("email", "Email", { type: "email" })}
          {f("website", "Website")}
        </div>
      </section>

      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>GST</h2>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="gst_registered" checked={gst} onChange={(e) => setGst(e.target.checked)} className="size-4 accent-white" />
          Marktr is GST-registered (add GST to bills)
        </label>
        {gst ? (
          <div className="grid gap-5 sm:grid-cols-3">
            {f("gst_number", "Your GST number", { maxLength: 15, className: `${input} uppercase` })}
            {f("gst_rate", "GST rate %", { inputMode: "decimal" })}
            {f("default_sac", "Default SAC code")}
            <p className="text-sm text-muted sm:col-span-3">Clients in your state get CGST + SGST; other states get IGST. Check rates and SAC with your CA.</p>
          </div>
        ) : (
          <p className="text-sm text-muted">Bills show no GST and say &quot;Supplier not registered under GST&quot;.</p>
        )}
      </section>

      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Getting paid</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {f("upi_id", "UPI ID (for the QR code on bills)", { placeholder: "marktr@okhdfcbank" })}
          {f("account_name", "Account name")}
          {f("bank_name", "Bank")}
          {f("account_number", "Account number", { inputMode: "numeric" })}
          {f("ifsc", "IFSC", { className: `${input} uppercase` })}
        </div>
      </section>

      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Bills</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {f("invoice_prefix", "Bill number prefix", { maxLength: 8, className: `${input} uppercase` })}
          {f("payment_terms_days", "Pay within (days)", { type: "number", min: 0, max: 120 })}
          <div className="sm:col-span-2">{f("bill_footer", "Footer line")}</div>
          <p className="text-sm text-muted sm:col-span-2">Bills are numbered like <b className="text-white">{s.invoice_prefix}/2026-27/001</b>, starting again at 001 every April.</p>
        </div>
      </section>

      <FormError message={state.error} />
      {state.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton pending={pending}>Save settings</SubmitButton>
    </form>
  );
}
