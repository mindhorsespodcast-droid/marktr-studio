"use client";
import { useFormAction } from "@/components/useFormAction";
import Link from "next/link";
import type { FormState } from "@/lib/forms";
import { INDIAN_STATES } from "@/lib/india";
import { btnSecondary, card, h2, input, label } from "@/components/ui";
import { FormError } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export type ClientRow = {
  id?: string;
  business_name?: string;
  contact_person?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  gst_number?: string | null;
  notes?: string | null;
  missed_shoots?: string;
  is_active?: boolean;
};

type Pkg = { id: string; name: string; price: number; shoots_per_month: number };

export function ClientForm({
  action,
  client = {},
  packages,
  today,
}: {
  action: (p: FormState, fd: FormData) => Promise<FormState>;
  client?: ClientRow;
  packages?: Pkg[]; // only when creating
  today: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  const c = client;
  const isNew = !c.id;
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Business</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="business_name" className={label}>Business name *</label>
            <input id="business_name" name="business_name" required defaultValue={c.business_name} className={input} />
          </div>
          <div>
            <label htmlFor="gst_number" className={label}>GST number</label>
            <input id="gst_number" name="gst_number" defaultValue={c.gst_number ?? ""} maxLength={15}
              placeholder="27ABCDE1234F1Z5" className={`${input} uppercase`} />
          </div>
          <div>
            <label htmlFor="state" className={label}>State</label>
            <select id="state" name="state" defaultValue={c.state ?? ""} className={input}>
              <option value="">Select state</option>
              {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="city" className={label}>City</label>
            <input id="city" name="city" defaultValue={c.city ?? ""} className={input} />
          </div>
          <div>
            <label htmlFor="address" className={label}>Address</label>
            <input id="address" name="address" defaultValue={c.address ?? ""} className={input} />
          </div>
        </div>
      </section>

      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Contact</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="contact_person" className={label}>Contact person</label>
            <input id="contact_person" name="contact_person" defaultValue={c.contact_person ?? ""} className={input} />
          </div>
          <div>
            <label htmlFor="email" className={label}>Email</label>
            <input id="email" name="email" type="email" defaultValue={c.email ?? ""} className={input} />
          </div>
          <div>
            <label htmlFor="phone" className={label}>Phone</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={c.phone ?? ""} className={input} />
          </div>
          <div>
            <label htmlFor="whatsapp" className={label}>WhatsApp number</label>
            <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={c.whatsapp ?? ""}
              placeholder="Same as phone? Copy it here" className={input} />
          </div>
        </div>
      </section>

      {isNew && packages && (
        <section className={`${card} space-y-5 p-5 sm:p-6`}>
          <h2 className={h2}>Package</h2>
          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="package_id" className={label}>Package</label>
              <select id="package_id" name="package_id" className={input} defaultValue="">
                <option value="">No package yet</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {p.shoots_per_month} shoots/month</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="start_date" className={label}>Starts on</label>
              <input id="start_date" name="start_date" type="date" defaultValue={today} className={input} />
            </div>
            <div>
              <label htmlFor="monthly_price" className={label}>Custom price (₹/month)</label>
              <input id="monthly_price" name="monthly_price" inputMode="numeric" placeholder="Leave empty for package price" className={input} />
            </div>
          </div>
        </section>
      )}

      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>Settings and notes</h2>
        <fieldset>
          <legend className={label}>If a shoot is missed this month</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["carry_forward", "Carry forward", "Unused shoots move to next month"],
              ["expire", "Expire", "Unused shoots are lost at month end"],
            ].map(([v, t, d]) => (
              <label key={v} className="flex min-h-11 cursor-pointer gap-3 rounded-md border border-line-strong p-4 has-[:checked]:border-white">
                <input type="radio" name="missed_shoots" value={v} defaultChecked={(c.missed_shoots ?? "carry_forward") === v} className="mt-1 accent-white" />
                <span><span className="block text-sm font-semibold">{t}</span><span className="text-sm text-muted">{d}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="notes" className={label}>Notes</label>
          <textarea id="notes" name="notes" rows={4} defaultValue={c.notes ?? ""} className={input} />
        </div>
        {!isNew && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="is_active" value="on" defaultChecked={c.is_active !== false} className="size-4 accent-white" />
            Active client
            <input type="hidden" name="is_active" value="off" />
          </label>
        )}
      </section>

      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending}>{isNew ? "Add client" : "Save changes"}</SubmitButton>
        <Link href={isNew ? "/clients" : `/clients/${c.id}`} className={btnSecondary}>Cancel</Link>
      </div>
    </form>
  );
}
