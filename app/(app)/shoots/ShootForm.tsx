"use client";
import { useFormAction } from "@/components/useFormAction";
import Link from "next/link";
import { useState } from "react";
import type { ShootFormState } from "./actions";
import { niceDate, niceTime } from "@/lib/format";
import { PAYMENT_LABEL } from "@/lib/status";
import { btnPrimary, btnSecondary, card, h2, input, label } from "@/components/ui";
import { FormError } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

type Client = { id: string; business_name: string; address: string | null; city: string | null; contact_person: string | null; phone: string | null };
type Person = { id: string; full_name: string; role: string };
type Gear = { id: string; name: string; category: string | null };
export type ShootValues = {
  id?: string; client_id?: string; shoot_date?: string; start_time?: string; end_time?: string; location?: string | null;
  title?: string | null; brief?: string | null; onsite_contact?: string | null; payment_status?: string; staff?: string[]; equipment?: string[];
};

export function ShootForm({
  action, clients, people, gear, values,
}: {
  action: (p: ShootFormState, fd: FormData) => Promise<ShootFormState>;
  clients: Client[]; people: Person[]; gear: Gear[]; values: ShootValues;
}) {
  const { state, onSubmit, pending } = useFormAction(action, {} as ShootFormState);
  const [location, setLocation] = useState(values.location ?? "");
  const [contact, setContact] = useState(values.onsite_contact ?? "");

  function onClient(id: string) {
    const c = clients.find((x) => x.id === id);
    if (!c) return;
    if (!location) setLocation([c.address, c.city].filter(Boolean).join(", "));
    if (!contact) setContact([c.contact_person, c.phone].filter(Boolean).join(" - "));
  }

  const hasConflicts = Boolean(state.conflicts?.length);

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <h2 className={h2}>When and where</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="client_id" className={label}>Client *</label>
            <select id="client_id" name="client_id" required defaultValue={values.client_id ?? ""} onChange={(e) => onClient(e.target.value)} className={input}>
              <option value="" disabled>Select client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            <div className="col-span-3 sm:col-span-1">
              <label htmlFor="shoot_date" className={label}>Date *</label>
              <input id="shoot_date" name="shoot_date" type="date" required defaultValue={values.shoot_date} className={input} />
            </div>
            <div className="col-span-3 min-[400px]:col-span-1 sm:col-span-1">
              <label htmlFor="start_time" className={label}>Start *</label>
              <input id="start_time" name="start_time" type="time" required defaultValue={values.start_time?.slice(0, 5) ?? "10:00"} className={input} />
            </div>
            <div className="col-span-3 min-[400px]:col-span-2 sm:col-span-1">
              <label htmlFor="end_time" className={label}>End *</label>
              <input id="end_time" name="end_time" type="time" required defaultValue={values.end_time?.slice(0, 5) ?? "13:00"} className={input} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="location" className={label}>Location</label>
            <input id="location" name="location" value={location} onChange={(e) => setLocation(e.target.value)} className={input} />
          </div>
          <div>
            <label htmlFor="title" className={label}>Shoot title</label>
            <input id="title" name="title" defaultValue={values.title ?? ""} placeholder="e.g. Diwali reels" className={input} />
          </div>
          <div>
            <label htmlFor="onsite_contact" className={label}>On-site contact (shown to staff)</label>
            <input id="onsite_contact" name="onsite_contact" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Name - phone" className={input} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="brief" className={label}>Brief for the team</label>
            <textarea id="brief" name="brief" rows={3} defaultValue={values.brief ?? ""} placeholder="What to shoot, shot list, style notes" className={input} />
          </div>
        </div>
      </section>

      <section className={`${card} grid gap-6 p-5 sm:grid-cols-2 sm:p-6`}>
        <fieldset>
          <legend className={`${h2} mb-4`}>Team</legend>
          <div className="space-y-2">
            {people.map((p) => (
              <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line px-3 has-[:checked]:border-white">
                <input type="checkbox" name="staff" value={p.id} defaultChecked={values.staff?.includes(p.id)} className="size-4 accent-white" />
                <span className="text-sm font-semibold">{p.full_name}</span>
                <span className="ml-auto text-[11px] uppercase tracking-[0.12em] text-muted">{p.role}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className={`${h2} mb-4`}>Equipment</legend>
          <div className="space-y-2">
            {gear.map((g) => (
              <label key={g.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line px-3 has-[:checked]:border-white">
                <input type="checkbox" name="equipment" value={g.id} defaultChecked={values.equipment?.includes(g.id)} className="size-4 accent-white" />
                <span className="text-sm font-semibold">{g.name}</span>
                <span className="ml-auto text-[11px] uppercase tracking-[0.12em] text-muted">{g.category}</span>
              </label>
            ))}
            {gear.length === 0 && <p className="text-sm text-muted">No equipment added yet.</p>}
          </div>
        </fieldset>
      </section>

      <section className={`${card} p-5 sm:p-6`}>
        <label htmlFor="payment_status" className={label}>Payment status (separate from shoot status)</label>
        <select id="payment_status" name="payment_status" defaultValue={values.payment_status ?? "included_in_package"} className={`${input} sm:max-w-xs`}>
          {Object.entries(PAYMENT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </section>

      {hasConflicts && (
        <div role="alert" className="rounded-xl border border-pending/50 bg-pending/10 p-5">
          <p className="mb-3 font-bold text-pending">Booking warning</p>
          <ul className="mb-4 space-y-1 text-sm">
            {state.conflicts!.map((c, i) => c.kind === "leave" ? (
              <li key={i}>
                <span className="font-semibold">{c.name}</span> {c.status === "approved" ? "is on leave" : "has asked for leave"}{" "}
                {c.half_day ? "for half the day" : c.from_date === c.to_date ? "that day" : `from ${niceDate(c.from_date, { year: false })} to ${niceDate(c.to_date, { year: false })}`}.
              </li>
            ) : (
              <li key={i}>
                <span className="font-semibold">{c.name}</span> is already booked for{" "}
                <Link href={`/shoots/${c.shoot_id}`} target="_blank" className="underline">{c.client}</Link>{" "}
                ({niceTime(c.start_time)}–{niceTime(c.end_time)}).
              </li>
            ))}
          </ul>
          <p className="mb-4 text-sm text-muted">Change the date, time, team or equipment and save again, or book anyway.</p>
          <SubmitButton pending={pending} name="confirm" value="yes" className={btnPrimary}>Book anyway</SubmitButton>
        </div>
      )}

      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending} pendingText="Checking...">{values.id ? "Save shoot" : "Book shoot"}</SubmitButton>
        <Link href={values.id ? `/shoots/${values.id}` : "/calendar"} className={btnSecondary}>Cancel</Link>
      </div>
    </form>
  );
}
