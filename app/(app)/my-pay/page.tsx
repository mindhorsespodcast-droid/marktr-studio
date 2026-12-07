import Link from "next/link";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, niceDate, rupees, todayIST } from "@/lib/format";
import { APPROVAL_LABEL, LEAVE_LABEL, monthLabel, n } from "@/lib/pay";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, eyebrow, h2, input, label } from "@/components/ui";
import { cancelLeaveAction, claimOvertimeAction, requestLeaveAction, withdrawOvertimeAction } from "./actions";

export const metadata = { title: "My pay" };

const TONE: Record<string, string> = {
  waiting: "border-pending/40 bg-pending/10 text-pending", requested: "border-pending/40 bg-pending/10 text-pending",
  approved: "border-shot/40 bg-shot/10 text-shot", rejected: "border-line text-muted",
};
function Status({ s, text }: { s: string; text: string }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${TONE[s] ?? "border-line text-muted"}`}>{text}</span>;
}

export default async function MyPayPage() {
  const me = await getMe();
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: slips }, { data: leaves }, { data: overtime }, { data: shootPay }, { data: advances }, { data: shoots }] = await Promise.all([
    supabase.from("salary_slips").select("id, slip_no, month, payable, status, paid_on").eq("staff_id", me.id).order("month", { ascending: false }),
    supabase.from("leaves").select("*").eq("staff_id", me.id).gte("to_date", addDays(today, -60)).order("from_date", { ascending: false }),
    supabase.from("overtime").select("*").eq("staff_id", me.id).is("slip_id", null).order("work_date", { ascending: false }),
    supabase.from("shoot_pay").select("id, amount, status, shoot_id").eq("staff_id", me.id).is("slip_id", null).order("created_at", { ascending: false }),
    supabase.from("advances").select("id, amount, given_on, note, monthly_cut, advance_recoveries(amount)").eq("staff_id", me.id).order("given_on", { ascending: false }),
    supabase.from("my_shoots").select("id, shoot_date, client_name, status").gte("shoot_date", addDays(today, -45)).lte("shoot_date", today).neq("status", "pending").neq("status", "cancelled").order("shoot_date", { ascending: false }),
  ]);
  // Staff can't read the clients table, so take client names from their own shoots list
  const payIds = (shootPay ?? []).map((s) => s.shoot_id);
  const { data: payShoots } = payIds.length
    ? await supabase.from("my_shoots").select("id, shoot_date, client_name").in("id", payIds)
    : { data: [] };
  const shootOf = (id: string) => payShoots?.find((x) => x.id === id);
  const owed = (advances ?? []).map((a) => ({ ...a, owed: Number(a.amount) - (a.advance_recoveries ?? []).reduce((s, r) => s + Number(r.amount), 0) }))
    .filter((a) => a.owed > 0);
  const notOnSlip = [...(shootPay ?? []), ...(overtime ?? [])].filter((x) => x.status !== "rejected");

  return (
    <>
      <PageHeader kicker="Only you can see this" title="My pay" />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>Salary slips</h2>
          {!slips?.length ? <p className="text-sm text-muted">No slips yet. You&apos;ll get a notification when the owner finalises your salary.</p> : (
            <ul className="divide-y divide-line">
              {slips.map((s) => (
                <li key={s.id}>
                  <Link href={`/print/salary/${s.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-3">
                    <span>
                      <span className="block font-bold">{monthLabel(s.month)}</span>
                      <span className="text-xs text-muted">{s.slip_no}{s.paid_on ? ` · paid ${niceDate(s.paid_on, { weekday: false, year: false })}` : ""}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <b className="text-lg">{rupees(s.payable)}</b>
                      <Status s={s.status === "paid" ? "approved" : "waiting"} text={s.status === "paid" ? "Paid" : "Not paid yet"} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-1`}>For your next slip</h2>
          <p className="mb-4 text-sm text-muted">Shoot pay and overtime count after the owner approves them.</p>
          {!notOnSlip.length ? <p className="text-sm text-muted">Nothing yet.</p> : (
            <ul className="divide-y divide-line text-sm">
              {(shootPay ?? []).filter((x) => x.status !== "rejected").map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span><span className="block font-semibold">Shoot: {shootOf(s.shoot_id)?.client_name ?? "—"}</span><span className="text-xs text-muted">{shootOf(s.shoot_id)?.shoot_date ? niceDate(shootOf(s.shoot_id)!.shoot_date!, { year: false }) : ""}</span></span>
                  <span className="flex items-center gap-3"><b>{rupees(s.amount)}</b><Status s={s.status} text={APPROVAL_LABEL[s.status]} /></span>
                </li>
              ))}
              {(overtime ?? []).filter((x) => x.status !== "rejected").map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span className="min-w-0"><span className="block font-semibold">Overtime: {n(o.hours)} h</span><span className="text-xs text-muted">{niceDate(o.work_date, { year: false })} · {o.reason}</span></span>
                  <span className="flex items-center gap-3">
                    <b>{rupees(o.amount)}</b><Status s={o.status} text={APPROVAL_LABEL[o.status]} />
                    {o.status === "waiting" && o.source === "claim" && (
                      <ActionForm action={withdrawOvertimeAction.bind(null, o.id)} confirm="Withdraw this overtime claim?">
                        <button className="min-h-11 text-xs text-muted underline">Withdraw</button>
                      </ActionForm>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {owed.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className={`${eyebrow} mb-2`}>Advance still to pay back</p>
              <ul className="space-y-1 text-sm">
                {owed.map((a) => (
                  <li key={a.id}><b>{rupees(a.owed)}</b> <span className="text-muted">of {rupees(a.amount)} (given {niceDate(a.given_on, { weekday: false })}) · cut {a.monthly_cut ? `${rupees(a.monthly_cut)}/month` : "on next slip"}</span></li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>Leave</h2>
          <ul className="mb-5 divide-y divide-line text-sm">
            {(leaves ?? []).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0">
                  <span className="block font-semibold">{niceDate(l.from_date, { year: false })}{l.to_date !== l.from_date ? ` to ${niceDate(l.to_date, { year: false })}` : ""}{l.half_day ? " (half day)" : ""}</span>
                  {l.reason && <span className="text-xs text-muted">{l.reason}</span>}
                </span>
                <span className="flex items-center gap-3">
                  <Status s={l.status} text={LEAVE_LABEL[l.status]} />
                  {l.status === "requested" && (
                    <ActionForm action={cancelLeaveAction.bind(null, l.id)} confirm="Cancel this leave request?">
                      <button className="min-h-11 text-xs text-muted underline">Cancel</button>
                    </ActionForm>
                  )}
                </span>
              </li>
            ))}
            {!leaves?.length && <li className="py-2 text-muted">No leave recently.</li>}
          </ul>
          <ActionForm action={requestLeaveAction} reset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <p className={`${eyebrow} sm:col-span-2`}>Ask for leave</p>
            <div><label htmlFor="from_date" className={label}>From</label><input id="from_date" name="from_date" type="date" min={today} required className={input} /></div>
            <div><label htmlFor="to_date" className={label}>To (same day if empty)</label><input id="to_date" name="to_date" type="date" min={today} className={input} /></div>
            <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2"><input type="checkbox" name="half_day" className="size-5 accent-white" /> Half day</label>
            <div className="sm:col-span-2"><label htmlFor="reason" className={label}>Reason</label><input id="reason" name="reason" className={input} /></div>
            <div className="sm:col-span-2"><button className={btnPrimary}>Send request</button></div>
          </ActionForm>
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-1`}>Claim overtime</h2>
          <p className="mb-4 text-sm text-muted">If a shoot ran long, it&apos;s usually added for you automatically. Claim anything else here.</p>
          <ActionForm action={claimOvertimeAction} reset className="grid gap-3 sm:grid-cols-2">
            <div><label htmlFor="work_date" className={label}>Date</label><input id="work_date" name="work_date" type="date" max={today} defaultValue={today} required className={input} /></div>
            <div><label htmlFor="hours" className={label}>Extra hours</label><input id="hours" name="hours" inputMode="decimal" placeholder="e.g. 1.5" required className={input} /></div>
            <div className="sm:col-span-2">
              <label htmlFor="shoot_id" className={label}>Shoot (optional)</label>
              <select id="shoot_id" name="shoot_id" defaultValue="" className={input}>
                <option value="">Not for a shoot</option>
                {(shoots ?? []).map((s) => <option key={s.id!} value={s.id!}>{s.client_name} · {niceDate(s.shoot_date!, { year: false })}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2"><label htmlFor="ot_reason" className={label}>What was the extra work?</label><input id="ot_reason" name="reason" required className={input} /></div>
            <div className="sm:col-span-2"><button className={btnSecondary}>Send claim</button></div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
