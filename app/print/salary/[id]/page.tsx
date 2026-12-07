import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { niceDate, rupees } from "@/lib/format";
import { PAYMENT_MODE_LABEL, rupeesInWords } from "@/lib/money";
import { days, monthLabel, type PayLine } from "@/lib/pay";
import { ROLE_LABEL } from "@/lib/status";
import { PrintButton } from "../../invoice/[id]/PrintButton";

export const metadata = { title: "Salary slip" };

// A clean white A4 salary slip. The Owner sees every slip; others only their own
// (the database returns nothing for anyone else's).
export default async function PrintSalaryPage({ params }: PageProps<"/print/salary/[id]">) {
  const me = await getMe();
  const { id } = await params;
  const supabase = await createClient();
  const { data: slip } = await supabase.from("salary_slips").select("*").eq("id", id).maybeSingle();
  if (!slip) notFound();
  // Letterhead only (name, address, tagline). Staff can't read settings directly.
  const { data: s } = await createAdminClient().from("agency_settings")
    .select("business_name, tagline, address, city, state, phone, email, website").eq("id", 1).single();

  const lines = slip.lines as unknown as PayLine[];
  const earnings = lines.filter((l) => l.amount > 0);
  const deductions = lines.filter((l) => l.amount < 0);
  const lbl = "text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500";
  const back = me.role === "owner" ? `/salaries/${slip.staff_id}?m=${slip.month.slice(0, 7)}` : "/my-pay";

  return (
    <div className="min-h-dvh bg-neutral-200 py-6 text-black print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap justify-between gap-3 px-4">
        <Link href={back} className="inline-flex min-h-11 items-center rounded-md border border-black px-5 text-[13px] font-bold uppercase tracking-[0.08em]">← Back</Link>
        <PrintButton />
      </div>
      <article className="relative mx-auto w-full max-w-[210mm] bg-white p-6 shadow-xl sm:p-12 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-black pb-6">
          <div>
            <Image src="/logo-print.png" alt={s?.business_name ?? "Marktr"} width={194} height={42} unoptimized />
            <div className="mt-4 text-xs leading-relaxed text-neutral-700">
              {[s?.address, [s?.city, s?.state].filter(Boolean).join(", ")].filter(Boolean).map((l) => <p key={l}>{l}</p>)}
              {(s?.phone || s?.email) && <p>{[s?.phone, s?.email].filter(Boolean).join(" · ")}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-black uppercase tracking-tight sm:text-4xl">Salary slip</p>
            <p className="mt-2 text-sm font-bold">{monthLabel(slip.month)}</p>
            <p className="text-xs text-neutral-600">{slip.slip_no}</p>
            {slip.status === "paid" && (
              <p className="mt-3 inline-block rotate-[-6deg] border-[3px] border-green-700 px-3 py-0.5 text-xl font-black uppercase text-green-700 print:[print-color-adjust:exact]">Paid</p>
            )}
          </div>
        </header>

        <section className="grid gap-6 py-6 sm:grid-cols-2">
          <div>
            <p className={lbl}>Employee</p>
            <p className="mt-1 text-lg font-extrabold">{slip.staff_name}</p>
            <p className="text-xs text-neutral-700">{ROLE_LABEL[slip.staff_role]}</p>
          </div>
          <div className="text-xs leading-relaxed text-neutral-700 sm:text-right">
            <p className={lbl}>Days</p>
            <p className="mt-1">Days in month: <b className="text-black">{slip.days_in_month}</b></p>
            <p>Leave taken: <b className="text-black">{days(slip.leave_days)}</b> ({days(slip.paid_leave_allowance)} paid allowed)</p>
            <p>Unpaid leave: <b className="text-black">{days(slip.unpaid_days)}</b></p>
          </div>
        </section>

        <div className="grid gap-6 sm:grid-cols-2">
          <Table title="Earnings" rows={earnings} total={Number(slip.earnings)} />
          <Table title="Deductions" rows={deductions} total={Number(slip.deductions)} />
        </div>

        <section className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t-2 border-black pt-4">
          <div className="max-w-sm text-xs">
            <p className={lbl}>Amount in words</p>
            <p className="mt-1 font-semibold">{rupeesInWords(Number(slip.payable))}</p>
          </div>
          <div className="text-right">
            <p className={lbl}>Net pay</p>
            <p className="text-3xl font-black">{rupees(slip.payable)}</p>
          </div>
        </section>

        {(slip.notes as unknown as string[]).length > 0 && (
          <ul className="mt-4 space-y-1 text-xs text-neutral-600">
            {(slip.notes as unknown as string[]).map((t) => <li key={t}>Note: {t}</li>)}
          </ul>
        )}

        <section className="mt-8 grid gap-6 border-t border-neutral-300 pt-6 text-xs leading-relaxed sm:grid-cols-2">
          <div>
            <p className={lbl}>Paid to</p>
            {slip.pay_upi && <p className="mt-1">UPI: <b>{slip.pay_upi}</b></p>}
            {slip.account_number && <p>{slip.bank_name} · A/c {slip.account_number}{slip.ifsc ? ` · IFSC ${slip.ifsc}` : ""}</p>}
            {!slip.pay_upi && !slip.account_number && <p className="mt-1 text-neutral-500">—</p>}
          </div>
          <div className="sm:text-right">
            <p className={lbl}>Payment</p>
            {slip.status === "paid" && slip.paid_on
              ? <p className="mt-1">Paid on <b>{niceDate(slip.paid_on, { weekday: false })}</b> by {PAYMENT_MODE_LABEL[slip.paid_mode ?? "other"]}{slip.paid_ref ? ` · Ref ${slip.paid_ref}` : ""}</p>
              : <p className="mt-1">Not paid yet</p>}
          </div>
        </section>

        <footer className="mt-10 flex flex-wrap items-end justify-between gap-4 border-t-2 border-black pt-4 text-[10px] uppercase tracking-[0.2em] text-neutral-500">
          <span>This is a computer-generated slip and needs no signature.</span>
          <span>{s?.tagline}</span>
        </footer>
      </article>
    </div>
  );
}

function Table({ title, rows, total }: { title: string; rows: PayLine[]; total: number }) {
  return (
    <table className="w-full self-start text-sm">
      <thead>
        <tr className="bg-black text-left text-[10px] uppercase tracking-[0.16em] text-white print:[print-color-adjust:exact]">
          <th className="px-3 py-2">{title}</th><th className="px-3 py-2 text-right">₹</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-neutral-200 align-top">
            <td className="px-3 py-2">{r.label}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right">{rupees(Math.abs(r.amount))}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr className="border-b border-neutral-200"><td className="px-3 py-2 text-neutral-500">None</td><td /></tr>}
        <tr className="font-bold"><td className="px-3 py-2">Total {title.toLowerCase()}</td><td className="whitespace-nowrap px-3 py-2 text-right">{rupees(total)}</td></tr>
      </tbody>
    </table>
  );
}
