import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { rupees, todayIST } from "@/lib/format";
import { monthInfo, pickMonth, type SalaryCalc } from "@/lib/pay";
import { ROLE_LABEL } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/StatusBadge";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, eyebrow, td, th } from "@/components/ui";
import { finaliseAllAction } from "./actions";

export const metadata = { title: "Salaries" };

export default async function SalariesPage({ searchParams }: PageProps<"/salaries">) {
  await requireOwner();
  const m = pickMonth((await searchParams).m);
  const mi = monthInfo(m);
  const thisMonth = todayIST().slice(0, 7);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("salary_preview", { p_month: mi.first });
  const rows = (data ?? []).map((r) => ({ ...r, calc: r.calc as unknown as SalaryCalc | null }));

  const total = rows.reduce((a, r) => a + Number(r.payable ?? 0), 0);
  const paid = rows.filter((r) => r.slip_status === "paid").reduce((a, r) => a + Number(r.payable ?? 0), 0);
  const drafts = rows.filter((r) => !r.slip_id);
  const waiting = rows.reduce((a, r) => a + (r.calc?.waiting ?? 0), 0);

  return (
    <>
      <PageHeader kicker="Owner only" title="Salaries" actions={<Link href="/approvals" className={btnSecondary}>Approvals</Link>} />

      <nav aria-label="Month" className="mb-6 flex flex-wrap items-center gap-2">
        <Link href={`/salaries?m=${mi.prev}`} className={btnSecondary} aria-label="Previous month">←</Link>
        <p className="min-w-40 text-center text-lg font-extrabold uppercase tracking-tight">{mi.label}</p>
        <Link href={`/salaries?m=${mi.next}`} className={btnSecondary} aria-label="Next month">→</Link>
        {m !== thisMonth && <Link href="/salaries" className="min-h-11 px-3 py-3 text-sm text-muted underline">This month</Link>}
      </nav>

      {error && <p role="alert" className="mb-6 text-overdue">Couldn&apos;t load salaries. Please refresh.</p>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className={`${card} p-5`}><p className={eyebrow}>Total for the month</p><p className="mt-2 text-3xl font-extrabold">{rupees(total)}</p></div>
        <div className={`${card} p-5`}><p className={eyebrow}>Paid</p><p className="mt-2 text-3xl font-extrabold">{rupees(paid)}</p></div>
        <div className={`${card} p-5`}><p className={eyebrow}>Still to pay</p><p className="mt-2 text-3xl font-extrabold">{rupees(total - paid)}</p></div>
      </div>

      {waiting > 0 && (
        <p className="mb-6 rounded-md border border-pending/40 bg-pending/10 px-4 py-3 text-sm text-pending">
          {waiting} item{waiting === 1 ? " is" : "s are"} waiting for your approval (shoot pay, overtime, expenses or leave).{" "}
          <Link href="/approvals" className="font-semibold underline">Review them</Link> before finalising.
        </p>
      )}

      {rows.length === 0 ? (
        <div className={`${card} p-6 text-sm text-muted`}>
          Nobody has pay details yet. Open <Link href="/team" className="underline">Team</Link>, pick a person and click <b>Pay details</b>.
        </div>
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="space-y-3 md:hidden">
            {rows.map((r) => (
              <li key={r.staff_id}>
                <Link href={`/salaries/${r.staff_id}?m=${m}`} className={`${card} block p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">{r.full_name}</p>
                      <p className="text-xs text-muted">{ROLE_LABEL[r.role]}</p>
                    </div>
                    <p className="text-lg font-extrabold">{rupees(r.payable)}</p>
                  </div>
                  <div className="mt-3"><SlipState status={r.slip_status} /></div>
                </Link>
              </li>
            ))}
          </ul>
          {/* Desktop: table */}
          <div className={`${card} hidden overflow-x-auto md:block`}>
            <table className="w-full">
              <thead className="border-b border-line">
                <tr><th className={th}>Person</th><th className={th}>Breakdown</th><th className={`${th} text-right`}>To pay</th><th className={th}>Status</th><th className={th}><span className="sr-only">Open</span></th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.staff_id} className="border-b border-line last:border-0">
                    <td className={td}><p className="font-semibold">{r.full_name}</p><p className="text-xs text-muted">{ROLE_LABEL[r.role]}</p></td>
                    <td className={`${td} text-muted`}>{r.calc ? summary(r.calc) : `Slip ${r.slip_no}`}</td>
                    <td className={`${td} text-right text-base font-extrabold`}>{rupees(r.payable)}</td>
                    <td className={td}><SlipState status={r.slip_status} /></td>
                    <td className={`${td} text-right`}><Link href={`/salaries/${r.staff_id}?m=${m}`} className="font-semibold underline">Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {drafts.length > 0 && m <= thisMonth && (
            <ActionForm action={finaliseAllAction.bind(null, m)} className="mt-6 flex flex-wrap items-center gap-3"
              confirm={`Finalise ${drafts.length} salary slip${drafts.length === 1 ? "" : "s"} for ${mi.label}? The numbers are frozen after this (you can reopen a slip until it's marked paid).`}>
              <button className={btnPrimary}>Finalise all {drafts.length} drafts</button>
              <p className="text-sm text-muted">Or open each person to add an adjustment or change the advance cut first.</p>
            </ActionForm>
          )}
        </>
      )}
    </>
  );
}

function summary(c: SalaryCalc) {
  const sum = (k: string) => c.lines.filter((l) => l.kind === k).reduce((a, l) => a + l.amount, 0);
  const parts = [
    ["Fixed", sum("fixed")], ["Clients", sum("client")], ["Shoots", sum("shoot")], ["Overtime", sum("overtime")],
    ["Bonus", sum("bonus")], ["Expenses", sum("expense")], ["Leave", sum("leave")], ["Advance", sum("advance")],
  ].filter(([, v]) => v !== 0) as [string, number][];
  return parts.length ? parts.map(([k, v]) => `${k} ${v < 0 ? "−" : ""}${rupees(Math.abs(v))}`).join(" · ") : "Nothing this month";
}

function SlipState({ status }: { status: string | null }) {
  if (status === "paid") return <span className="inline-flex rounded-full border border-shot/40 bg-shot/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-shot">Paid</span>;
  if (status === "finalised") return <Pill>Finalised · not paid</Pill>;
  return <span className="inline-flex rounded-full border border-pending/40 bg-pending/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-pending">Draft</span>;
}
