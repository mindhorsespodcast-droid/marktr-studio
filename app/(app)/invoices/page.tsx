import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, rupees } from "@/lib/format";
import type { PaymentState } from "@/lib/money";
import { PageHeader } from "@/components/PageHeader";
import { PaymentBadge } from "@/components/PaymentBadge";
import { btnPrimary, card, eyebrow, td, th } from "@/components/ui";

export const metadata = { title: "Bills and payments" };

const FILTERS = {
  due: { label: "Money due", states: ["unpaid", "part_paid", "overdue"] },
  overdue: { label: "Overdue", states: ["overdue"] },
  draft: { label: "Drafts", states: ["draft"] },
  paid: { label: "Paid", states: ["paid"] },
  cancelled: { label: "Cancelled", states: ["cancelled"] },
  all: { label: "All", states: [] as string[] },
} as const;

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  await requireAdmin();
  const sp = await searchParams;
  const show = (typeof sp.show === "string" && sp.show in FILTERS ? sp.show : "all") as keyof typeof FILTERS;
  const supabase = await createClient();
  const [{ data: all }] = await Promise.all([
    supabase.from("invoice_summary").select("id, invoice_no, client_name, issue_date, due_date, total, paid, balance, payment_state").order("issue_date", { ascending: false }).order("seq", { ascending: false }),
  ]);
  const states: readonly string[] = FILTERS[show].states;
  const rows = (all ?? []).filter((r) => states.length === 0 || states.includes(r.payment_state ?? ""));
  const due = (all ?? []).filter((r) => ["unpaid", "part_paid", "overdue"].includes(r.payment_state ?? ""));
  const dueSum = due.reduce((a, r) => a + Number(r.balance), 0);
  const overdueSum = due.filter((r) => r.payment_state === "overdue").reduce((a, r) => a + Number(r.balance), 0);
  const tab = (active: boolean) => `inline-flex min-h-11 items-center rounded-md px-4 text-[12px] font-bold uppercase tracking-[0.1em] ${active ? "bg-white text-black" : "border border-line-strong text-muted hover:text-white"}`;

  return (
    <>
      <PageHeader kicker="Payments" title="Bills" actions={<Link href="/invoices/new" className={btnPrimary}>Create bill <span aria-hidden>↗</span></Link>} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-lg">
        <div className={`${card} p-5`}><p className={eyebrow}>Money due</p><p className={`mt-2 text-3xl font-extrabold ${dueSum ? "text-pending" : ""}`}>{rupees(dueSum)}</p></div>
        <div className={`${card} p-5`}><p className={eyebrow}>Overdue</p><p className={`mt-2 text-3xl font-extrabold ${overdueSum ? "text-overdue" : ""}`}>{rupees(overdueSum)}</p></div>
      </div>
      <nav aria-label="Filter bills" className="mb-6 flex flex-wrap gap-2">
        {Object.entries(FILTERS).map(([k, f]) => <Link key={k} href={`/invoices?show=${k}`} className={tab(show === k)} aria-current={show === k ? "page" : undefined}>{f.label}</Link>)}
      </nav>

      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/invoices/${r.id}`} className={`${card} block p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-bold">{r.client_name}</p><p className="text-sm text-muted">{r.invoice_no} · {niceDate(r.issue_date, { year: false, weekday: false })}</p></div>
                <PaymentBadge state={r.payment_state as PaymentState} />
              </div>
              <p className="mt-2 text-sm">{rupees(r.total)}{Number(r.balance) > 0 && r.payment_state !== "cancelled" && <> · <span className="text-pending">{rupees(r.balance)} due {niceDate(r.due_date, { year: false, weekday: false })}</span></>}</p>
            </Link>
          </li>
        ))}
      </ul>
      <div className={`${card} hidden overflow-x-auto md:block`}>
        <table className="w-full">
          <thead className="border-b border-line">
            <tr><th className={th}>Bill</th><th className={th}>Client</th><th className={th}>Due</th><th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Balance</th><th className={th}>Status</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-card-2">
                <td className={td}><Link href={`/invoices/${r.id}`} className="font-semibold hover:underline">{r.invoice_no}</Link><span className="block text-muted">{niceDate(r.issue_date)}</span></td>
                <td className={td}>{r.client_name}</td>
                <td className={td}>{niceDate(r.due_date, { weekday: false })}</td>
                <td className={`${td} text-right`}>{rupees(r.total)}</td>
                <td className={`${td} text-right font-semibold`}>{r.payment_state === "cancelled" ? "—" : rupees(r.balance)}</td>
                <td className={td}><PaymentBadge state={r.payment_state as PaymentState} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className={`${card} p-6 text-sm text-muted`}>No bills here.</p>}
    </>
  );
}
