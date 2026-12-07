import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, rupees, todayIST } from "@/lib/format";
import { PAYMENT_MODE_LABEL } from "@/lib/money";
import { LEAVE_LABEL, monthLabel } from "@/lib/pay";
import { ROLE_LABEL } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/StatusBadge";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, eyebrow, h2, input, label } from "@/components/ui";
import {
  addAdvanceAction, addBonusAction, addClientHandlerAction, addLeaveForAction, deleteAdvanceAction,
  deleteBonusAction, deleteClientHandlerAction, deleteLeaveAction, endClientHandlerAction, savePayDetailsAction,
} from "../../salaries/actions";

export const metadata = { title: "Pay details" };

export default async function PersonPayPage({ params }: PageProps<"/team/[id]">) {
  await requireOwner();
  const { id } = await params;
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: person }, { data: pay }, { data: handlers }, { data: clients }, { data: leaves }, { data: advances }, { data: bonuses }, { data: slips }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("staff_pay").select("*").eq("staff_id", id).maybeSingle(),
    supabase.from("client_handlers").select("*, clients(business_name)").eq("staff_id", id).order("end_date", { nullsFirst: true }).order("start_date", { ascending: false }),
    supabase.from("clients").select("id, business_name").eq("is_active", true).order("business_name"),
    supabase.from("leaves").select("*").eq("staff_id", id).order("from_date", { ascending: false }).limit(20),
    supabase.from("advances").select("*, advance_recoveries(amount)").eq("staff_id", id).order("given_on", { ascending: false }),
    supabase.from("bonuses").select("*").eq("staff_id", id).order("month", { ascending: false }).limit(20),
    supabase.from("salary_slips").select("id, slip_no, month, payable, status").eq("staff_id", id).order("month", { ascending: false }),
  ]);
  if (!person) notFound();

  const current = (handlers ?? []).filter((h) => !h.end_date || h.end_date >= today);
  const past = (handlers ?? []).filter((h) => h.end_date && h.end_date < today);
  const clientTotal = current.reduce((a, h) => a + Number(h.monthly_amount), 0);
  const money = (v: number | null | undefined) => (v ? String(Number(v)) : "");

  return (
    <>
      <PageHeader
        kicker={`Pay details · ${ROLE_LABEL[person.role]}`}
        title={person.full_name}
        actions={<>
          <Link href={`/salaries/${id}`} className={btnPrimary}>This month&apos;s salary</Link>
          <Link href="/team" className={btnSecondary}>Team</Link>
        </>}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------- Pay details ---------- */}
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-1`}>Pay</h2>
          <p className="mb-5 text-sm text-muted">Leave any you don&apos;t use at 0.</p>
          <ActionForm action={savePayDetailsAction.bind(null, id)} className="grid gap-4 sm:grid-cols-2">
            <Field id="fixed_salary" text="Fixed salary per month (₹)" value={money(pay?.fixed_salary)} />
            <Field id="per_shoot_rate" text="Per-shoot pay (₹)" value={money(pay?.per_shoot_rate)} hint="Added for each shoot they're on, after you approve." />
            <Field id="overtime_rate" text="Overtime per hour (₹)" value={money(pay?.overtime_rate)} />
            <Field id="normal_shoot_hours" text="Normal shoot hours" value={String(Number(pay?.normal_shoot_hours ?? 8))} hint="Longer shoots suggest overtime automatically." />
            <Field id="paid_leaves_per_month" text="Paid leave days per month" value={String(Number(pay?.paid_leaves_per_month ?? 0))} hint="Extra leave is cut from fixed salary." />
            <div><label htmlFor="joining_date" className={label}>Joining date</label><input id="joining_date" name="joining_date" type="date" defaultValue={pay?.joining_date ?? ""} className={input} /></div>
            <p className={`${eyebrow} pt-2 sm:col-span-2`}>Where to pay salary</p>
            <div className="sm:col-span-2"><label htmlFor="pay_upi" className={label}>UPI ID</label><input id="pay_upi" name="pay_upi" defaultValue={pay?.pay_upi ?? ""} className={input} /></div>
            <div><label htmlFor="bank_name" className={label}>Bank</label><input id="bank_name" name="bank_name" defaultValue={pay?.bank_name ?? ""} className={input} /></div>
            <div><label htmlFor="account_number" className={label}>Account number</label><input id="account_number" name="account_number" inputMode="numeric" defaultValue={pay?.account_number ?? ""} className={input} /></div>
            <div><label htmlFor="ifsc" className={label}>IFSC</label><input id="ifsc" name="ifsc" defaultValue={pay?.ifsc ?? ""} className={input} /></div>
            <div><label htmlFor="pan" className={label}>PAN (optional)</label><input id="pan" name="pan" defaultValue={pay?.pan ?? ""} className={input} /></div>
            <div className="sm:col-span-2"><label htmlFor="notes" className={label}>Notes</label><textarea id="notes" name="notes" rows={2} defaultValue={pay?.notes ?? ""} className={input} /></div>
            <div className="sm:col-span-2"><button className={btnPrimary}>{pay ? "Save pay details" : "Add pay details"}</button></div>
          </ActionForm>
        </section>

        <div className="space-y-6">
          {/* ---------- Clients handled ---------- */}
          <section className={`${card} p-5 sm:p-6`}>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={h2}>Client pay</h2>
              <p className="text-sm text-muted">{rupees(clientTotal)}/month now</p>
            </div>
            <p className="mb-4 text-sm text-muted">Paid each month the client has a package.</p>
            {current.length === 0 && <p className="mb-4 text-sm text-muted">Not handling any clients.</p>}
            <ul className="mb-5 divide-y divide-line">
              {current.map((h) => (
                <li key={h.id} className="py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/clients/${h.client_id}`} className="font-semibold underline-offset-4 hover:underline">{h.clients?.business_name}</Link>
                    <span className="font-bold">{rupees(h.monthly_amount)}/month</span>
                  </div>
                  <p className="text-xs text-muted">Since {niceDate(h.start_date, { weekday: false })}{h.end_date ? ` · until ${niceDate(h.end_date, { weekday: false })}` : ""}</p>
                  <EndHandler id={h.id} today={today} />
                </li>
              ))}
            </ul>
            <ActionForm action={addClientHandlerAction.bind(null, id, null)} reset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <p className={`${eyebrow} sm:col-span-2`}>Add a client</p>
              <div className="sm:col-span-2">
                <label htmlFor="client_id" className={label}>Client</label>
                <select id="client_id" name="client_id" required defaultValue="" className={input}>
                  <option value="" disabled>Select client</option>
                  {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
                </select>
              </div>
              <Field id="monthly_amount" text="Monthly amount (₹)" value="" required />
              <div><label htmlFor="start_date" className={label}>From</label><input id="start_date" name="start_date" type="date" defaultValue={`${today.slice(0, 7)}-01`} required className={input} /></div>
              <div className="sm:col-span-2"><button className={btnSecondary}>+ Add client</button></div>
            </ActionForm>
            {past.length > 0 && (
              <details className="mt-4">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-muted">Past clients ({past.length})</summary>
                <ul className="space-y-2 text-sm">
                  {past.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-muted">
                      <span>{h.clients?.business_name} · {rupees(h.monthly_amount)}/month · {niceDate(h.start_date, { weekday: false })} to {niceDate(h.end_date!, { weekday: false })}</span>
                      <ActionForm action={deleteClientHandlerAction.bind(null, h.id)} confirm="Remove this record completely? (Finalised slips are not affected.)">
                        <button className="min-h-11 underline">Remove</button>
                      </ActionForm>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          {/* ---------- Advances ---------- */}
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className={`${h2} mb-4`}>Advances</h2>
            <ul className="mb-5 divide-y divide-line">
              {(advances ?? []).map((a) => {
                const cut = (a.advance_recoveries ?? []).reduce((s, r) => s + Number(r.amount), 0);
                const owed = Number(a.amount) - cut;
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-semibold">{rupees(a.amount)} on {niceDate(a.given_on, { weekday: false })} · {PAYMENT_MODE_LABEL[a.mode]}</p>
                      <p className="text-xs text-muted">{a.note ? `${a.note} · ` : ""}{owed > 0 ? `${rupees(owed)} still owed · cut ${a.monthly_cut ? `${rupees(a.monthly_cut)}/month` : "all on next slip"}` : "Fully paid back"}</p>
                    </div>
                    {cut === 0 && (
                      <ActionForm action={deleteAdvanceAction.bind(null, a.id)} confirm="Remove this advance?">
                        <button className="min-h-11 text-muted underline">Remove</button>
                      </ActionForm>
                    )}
                  </li>
                );
              })}
              {!advances?.length && <li className="py-2 text-sm text-muted">No advances.</li>}
            </ul>
            <ActionForm action={addAdvanceAction.bind(null, id)} reset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <p className={`${eyebrow} sm:col-span-2`}>Give an advance</p>
              <Field id="adv_amount" name="amount" text="Amount (₹)" value="" required />
              <Field id="adv_cut" name="monthly_cut" text="Cut per month (₹)" value="" hint="Empty = cut it all on the next slip." />
              <div><label htmlFor="given_on" className={label}>Given on</label><input id="given_on" name="given_on" type="date" defaultValue={today} required className={input} /></div>
              <div>
                <label htmlFor="adv_mode" className={label}>How</label>
                <select id="adv_mode" name="mode" defaultValue="upi" className={input}>
                  {Object.entries(PAYMENT_MODE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2"><label htmlFor="adv_note" className={label}>Note</label><input id="adv_note" name="note" className={input} /></div>
              <div className="sm:col-span-2"><button className={btnSecondary}>+ Add advance</button></div>
            </ActionForm>
          </section>
        </div>

        {/* ---------- Bonuses ---------- */}
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>Bonuses</h2>
          <ul className="mb-5 divide-y divide-line">
            {(bonuses ?? []).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold">{rupees(b.amount)} · {monthLabel(b.month)}</p>
                  <p className="text-xs text-muted">{b.reason}{b.slip_id ? " · on a slip" : ""}</p>
                </div>
                {!b.slip_id && (
                  <ActionForm action={deleteBonusAction.bind(null, b.id)} confirm="Remove this bonus?">
                    <button className="min-h-11 text-muted underline">Remove</button>
                  </ActionForm>
                )}
              </li>
            ))}
            {!bonuses?.length && <li className="py-2 text-sm text-muted">No bonuses.</li>}
          </ul>
          <ActionForm action={addBonusAction.bind(null, id)} reset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <Field id="bonus_amount" name="amount" text="Amount (₹)" value="" required />
            <div><label htmlFor="bonus_month" className={label}>For month</label><input id="bonus_month" name="month" type="month" defaultValue={today.slice(0, 7)} required className={input} /></div>
            <div className="sm:col-span-2"><label htmlFor="bonus_reason" className={label}>Reason (prints on slip)</label><input id="bonus_reason" name="reason" required className={input} /></div>
            <div className="sm:col-span-2"><button className={btnSecondary}>+ Add bonus</button></div>
          </ActionForm>
        </section>

        {/* ---------- Leave ---------- */}
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>Leave</h2>
          <ul className="mb-5 divide-y divide-line">
            {(leaves ?? []).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold">{niceDate(l.from_date, { weekday: false })}{l.to_date !== l.from_date ? ` to ${niceDate(l.to_date, { weekday: false })}` : ""}{l.half_day ? " (half day)" : ""}</p>
                  {l.reason && <p className="text-xs text-muted">{l.reason}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <Pill>{LEAVE_LABEL[l.status]}</Pill>
                  <ActionForm action={deleteLeaveAction.bind(null, l.id)} confirm="Remove this leave? (Finalised slips are not affected.)">
                    <button className="min-h-11 text-muted underline">Remove</button>
                  </ActionForm>
                </div>
              </li>
            ))}
            {!leaves?.length && <li className="py-2 text-sm text-muted">No leave.</li>}
          </ul>
          <ActionForm action={addLeaveForAction.bind(null, id)} reset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <p className={`${eyebrow} sm:col-span-2`}>Add leave (approved straight away)</p>
            <div><label htmlFor="lv_from" className={label}>From</label><input id="lv_from" name="from_date" type="date" required className={input} /></div>
            <div><label htmlFor="lv_to" className={label}>To</label><input id="lv_to" name="to_date" type="date" className={input} /></div>
            <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" name="half_day" className="size-5 accent-white" /> Half day (single date)</label>
            <div className="sm:col-span-2"><label htmlFor="lv_reason" className={label}>Reason</label><input id="lv_reason" name="reason" className={input} /></div>
            <div className="sm:col-span-2"><button className={btnSecondary}>+ Add leave</button></div>
          </ActionForm>
        </section>

        {/* ---------- Slips ---------- */}
        <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
          <h2 className={`${h2} mb-4`}>Salary slips</h2>
          {!slips?.length ? <p className="text-sm text-muted">No finalised slips yet.</p> : (
            <ul className="divide-y divide-line">
              {slips.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <Link href={`/salaries/${id}?m=${s.month.slice(0, 7)}`} className="font-semibold underline-offset-4 hover:underline">{monthLabel(s.month)} · {s.slip_no}</Link>
                  <span className="flex items-center gap-3"><b>{rupees(s.payable)}</b><Pill>{s.status === "paid" ? "Paid" : "Not paid"}</Pill></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Field({ id, name, text, value, hint, required }: { id: string; name?: string; text: string; value: string; hint?: string; required?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{text}</label>
      <input id={id} name={name ?? id} inputMode="decimal" defaultValue={value} placeholder="0" required={required} className={input} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function EndHandler({ id, today }: { id: string; today: string }) {
  return (
    <details className="mt-1">
      <summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold text-muted hover:text-white">End / change amount</summary>
      <ActionForm action={endClientHandlerAction.bind(null, id)} className="flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor={`end-${id}`} className={label}>Last day</label>
          <input id={`end-${id}`} name="end_date" type="date" defaultValue={today} required className={input} />
        </div>
        <button className={btnSecondary}>End</button>
        <p className="w-full text-xs text-muted">To change the amount: end it, then add the client again with the new amount.</p>
      </ActionForm>
    </details>
  );
}
