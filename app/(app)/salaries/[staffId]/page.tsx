import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, rupees, todayIST } from "@/lib/format";
import { rupeesInWords, PAYMENT_MODE_LABEL } from "@/lib/money";
import { LINE_GROUP, days, monthInfo, pickMonth, type PayLine, type SalaryCalc } from "@/lib/pay";
import { ROLE_LABEL } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, eyebrow, h2, input, label } from "@/components/ui";
import { finaliseAction, markPaidAction, markUnpaidAction, reopenAction } from "../actions";

export const metadata = { title: "Salary" };

export default async function SalaryPersonPage({ params, searchParams }: PageProps<"/salaries/[staffId]">) {
  await requireOwner();
  const { staffId } = await params;
  const m = pickMonth((await searchParams).m);
  const mi = monthInfo(m);
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: rows }, { data: person }] = await Promise.all([
    supabase.rpc("salary_preview", { p_month: mi.first, p_staff: staffId }),
    supabase.from("profiles").select("id, full_name, role").eq("id", staffId).maybeSingle(),
  ]);
  if (!person) notFound();
  const row = rows?.[0];
  const { data: slip } = row?.slip_id
    ? await supabase.from("salary_slips").select("*").eq("id", row.slip_id).single()
    : { data: null };
  const calc = (row?.calc ?? null) as unknown as SalaryCalc | null;

  return (
    <>
      <PageHeader
        kicker={`Salary · ${ROLE_LABEL[person.role]}`}
        title={person.full_name}
        actions={<>
          <Link href={`/team/${staffId}`} className={btnSecondary}>Pay details</Link>
          <Link href={`/salaries?m=${m}`} className={btnSecondary}>All salaries</Link>
        </>}
      />

      <nav aria-label="Month" className="mb-6 flex flex-wrap items-center gap-2">
        <Link href={`/salaries/${staffId}?m=${mi.prev}`} className={btnSecondary} aria-label="Previous month">←</Link>
        <p className="min-w-40 text-center text-lg font-extrabold uppercase tracking-tight">{mi.label}</p>
        <Link href={`/salaries/${staffId}?m=${mi.next}`} className={btnSecondary} aria-label="Next month">→</Link>
      </nav>

      {slip ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={eyebrow}>Salary slip</p>
                <p className="mt-1 font-bold">{slip.slip_no}</p>
              </div>
              <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${slip.status === "paid" ? "border-shot/40 bg-shot/10 text-shot" : "border-line-strong text-muted"}`}>
                {slip.status === "paid" ? "Paid" : "Finalised · not paid"}
              </span>
            </div>
            <Lines lines={slip.lines as unknown as PayLine[]} />
            <Total amount={Number(slip.payable)} />
            <LeaveNote leave={Number(slip.leave_days)} allowance={Number(slip.paid_leave_allowance)} unpaid={Number(slip.unpaid_days)} />
            <Notes notes={slip.notes as unknown as string[]} />
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={`/print/salary/${slip.id}`} target="_blank" className={btnPrimary}>Print / PDF slip</Link>
              {slip.status === "finalised" && (
                <ActionForm action={reopenAction.bind(null, slip.id, staffId, m)}
                  confirm="Reopen this slip? It goes back to a draft so you can change it. The slip number will be freed.">
                  <button className={btnSecondary}>Reopen to change</button>
                </ActionForm>
              )}
            </div>
          </section>

          <section className={`${card} p-5 sm:p-6`}>
            <h2 className={`${h2} mb-4`}>Payment</h2>
            {slip.status === "paid" ? (
              <>
                <p className="text-sm">Paid on <b>{niceDate(slip.paid_on!, { weekday: false })}</b> by {PAYMENT_MODE_LABEL[slip.paid_mode ?? "other"]}{slip.paid_ref ? ` (${slip.paid_ref})` : ""}.</p>
                <ActionForm action={markUnpaidAction.bind(null, slip.id)} className="mt-4" confirm="Mark this salary as NOT paid?">
                  <button className="min-h-11 text-sm text-muted underline">Undo: mark as not paid</button>
                </ActionForm>
              </>
            ) : (
              <>
                <PayTo slip={slip} />
                <ActionForm action={markPaidAction.bind(null, slip.id)} className="mt-5 space-y-4">
                  <div><label htmlFor="paid_on" className={label}>Paid on</label><input id="paid_on" name="paid_on" type="date" defaultValue={today} required className={input} /></div>
                  <div>
                    <label htmlFor="mode" className={label}>How</label>
                    <select id="mode" name="mode" defaultValue="upi" className={input}>
                      {Object.entries(PAYMENT_MODE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div><label htmlFor="ref" className={label}>UPI / bank reference</label><input id="ref" name="ref" className={input} /></div>
                  <button className={btnPrimary}>Mark as paid</button>
                </ActionForm>
              </>
            )}
          </section>
        </div>
      ) : calc ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className={h2}>Draft</h2>
              <span className="inline-flex rounded-full border border-pending/40 bg-pending/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-pending">Not finalised</span>
            </div>
            {!calc.has_pay_details && (
              <p className="mb-4 text-sm text-muted">No pay details yet. <Link href={`/team/${staffId}`} className="underline">Add them</Link>.</p>
            )}
            <Lines lines={calc.lines} />
            <Total amount={calc.payable} label="To pay (before adjustment)" />
            <LeaveNote leave={calc.leave_days} allowance={calc.paid_leave_allowance} unpaid={calc.unpaid_days} />
            <Notes notes={calc.notes} waitingLink={calc.waiting > 0} />
          </section>

          <section className={`${card} p-5 sm:p-6`}>
            <h2 className={`${h2} mb-1`}>Finalise</h2>
            <p className="mb-5 text-sm text-muted">Locks the numbers and creates the slip. {person.full_name} gets a notification and can see it in My pay.</p>
            {m > today.slice(0, 7) ? (
              <p className="text-sm text-muted">This month hasn&apos;t started yet.</p>
            ) : (
              <ActionForm action={finaliseAction.bind(null, staffId, m)} className="space-y-4"
                confirm={`Finalise ${person.full_name}'s salary for ${mi.label}?`}>
                {calc.lines.filter((l) => l.kind === "advance").map((l) => (
                  <div key={l.ref}>
                    <label htmlFor={`cut_${l.ref}`} className={label}>Advance cut this month (₹)</label>
                    <input id={`cut_${l.ref}`} name={`cut_${l.ref}`} inputMode="numeric" defaultValue={Math.abs(l.amount)} className={input} />
                    <p className="mb-2 mt-1 text-xs text-muted">{rupees(l.outstanding)} still owed. Put 0 to skip this month.</p>
                  </div>
                ))}
                <fieldset>
                  <legend className={label}>Adjustment (optional)</legend>
                  <div className="flex gap-2">
                    <label className="sr-only" htmlFor="adj_sign">Add or take off</label>
                    <select id="adj_sign" name="adj_sign" className={`${input} w-28 shrink-0`}>
                      <option value="plus">+ Add</option><option value="minus">− Take off</option>
                    </select>
                    <label className="sr-only" htmlFor="adjustment">Amount</label>
                    <input id="adjustment" name="adjustment" inputMode="numeric" placeholder="₹0" className={`${input} min-w-0 flex-1`} />
                  </div>
                  <label className="sr-only" htmlFor="adjustment_note">Reason</label>
                  <input id="adjustment_note" name="adjustment_note" placeholder="Reason, e.g. joined on the 10th" className={`${input} mt-2`} />
                  <p className="mt-1 text-xs text-muted">Use this for anything unusual, like a client that started mid-month.</p>
                </fieldset>
                <button className={btnPrimary}>Finalise salary</button>
              </ActionForm>
            )}
          </section>
        </div>
      ) : (
        <p className={`${card} p-6 text-sm text-muted`}>Nothing to show for this month.</p>
      )}
    </>
  );
}

function Lines({ lines }: { lines: PayLine[] }) {
  if (!lines.length) return <p className="text-sm text-muted">Nothing for this month yet.</p>;
  return (
    <dl className="divide-y divide-line text-sm">
      {lines.map((l, i) => (
        <div key={i} className="flex items-start justify-between gap-4 py-3">
          <dt className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{LINE_GROUP[l.kind] ?? l.kind}</span>
            <span className="break-words">{l.label}</span>
          </dt>
          <dd className={`shrink-0 font-semibold ${l.amount < 0 ? "text-overdue" : ""}`}>{l.amount < 0 ? `− ${rupees(-l.amount)}` : rupees(l.amount)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Total({ amount, label = "To pay" }: { amount: number; label?: string }) {
  return (
    <div className="mt-2 border-t border-line-strong pt-4">
      <div className="flex items-baseline justify-between gap-4"><p className="font-extrabold uppercase tracking-tight">{label}</p><p className="text-3xl font-extrabold">{rupees(amount)}</p></div>
      <p className="mt-1 text-right text-xs text-muted">{rupeesInWords(amount)}</p>
    </div>
  );
}

function LeaveNote({ leave, allowance, unpaid }: { leave: number; allowance: number; unpaid: number }) {
  if (!leave) return null;
  return <p className="mt-4 text-sm text-muted">Leave this month: {days(leave)} ({days(allowance)} paid allowed, {days(unpaid)} unpaid).</p>;
}

function Notes({ notes, waitingLink }: { notes: string[]; waitingLink?: boolean }) {
  if (!notes?.length) return null;
  return (
    <ul className="mt-4 space-y-2 text-sm">
      {notes.map((t) => (
        <li key={t} className="rounded-md border border-line bg-card-2 px-3 py-2 text-muted">
          {t} {waitingLink && t.includes("waiting") && <Link href="/approvals" className="font-semibold text-white underline">Open approvals</Link>}
        </li>
      ))}
    </ul>
  );
}

function PayTo({ slip }: { slip: { pay_upi: string | null; bank_name: string | null; account_number: string | null; ifsc: string | null } }) {
  if (!slip.pay_upi && !slip.account_number) return <p className="text-sm text-muted">No UPI or bank details saved for this person.</p>;
  return (
    <div className="text-sm">
      <p className={eyebrow}>Pay to</p>
      {slip.pay_upi && <p className="mt-1">UPI: <b className="break-all">{slip.pay_upi}</b></p>}
      {slip.account_number && <p>{slip.bank_name} · A/c {slip.account_number}{slip.ifsc ? ` · ${slip.ifsc}` : ""}</p>}
    </div>
  );
}
