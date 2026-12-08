import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, niceTime, todayIST } from "@/lib/format";
import { PAYMENT_LABEL, SHOOT_STATUSES, STATUS_LABEL, type ShootStatus } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { Pill, StatusBadge } from "@/components/StatusBadge";
import { btnPrimary, card, td, th } from "@/components/ui";

export const metadata = { title: "All shoots" };

const VIEWS = { upcoming: "Upcoming", overdue: "Overdue", edit: "Edit pending", past: "Past", all: "All" } as const;

export default async function ShootsPage({ searchParams }: PageProps<"/shoots">) {
  await requireAdmin();
  const sp = await searchParams;
  const view = (typeof sp.view === "string" && sp.view in VIEWS ? sp.view : "upcoming") as keyof typeof VIEWS;
  const status = typeof sp.status === "string" && SHOOT_STATUSES.includes(sp.status as ShootStatus) ? sp.status : "";
  const today = todayIST();
  const supabase = await createClient();

  let q = supabase.from("shoots").select("id, shoot_date, start_time, end_time, title, status, payment_status, clients(business_name), shoot_staff(profiles(full_name))");
  if (view === "upcoming") q = q.gte("shoot_date", today).order("shoot_date").order("start_time");
  if (view === "overdue") q = q.lt("shoot_date", today).eq("status", "pending").order("shoot_date");
  if (view === "edit") q = q.in("status", ["shot", "editing"]).order("shoot_date");
  if (view === "past") q = q.lt("shoot_date", today).order("shoot_date", { ascending: false });
  if (view === "all") q = q.order("shoot_date", { ascending: false });
  if (status) q = q.eq("status", status as ShootStatus);
  const { data: shoots } = await q.limit(300);

  const link = (v: string, s: string) => `/shoots?view=${v}${s ? `&status=${s}` : ""}`;
  const tab = (active: boolean) => `inline-flex min-h-11 items-center rounded-md px-4 text-[12px] font-bold uppercase tracking-[0.1em] ${active ? "bg-white text-black" : "border border-line-strong text-muted hover:text-white"}`;

  return (
    <>
      <PageHeader kicker="Shoots" title="All shoots" actions={<Link href="/shoots/new" className={btnPrimary}>Book shoot <span aria-hidden>↗</span></Link>} />
      <nav aria-label="Which shoots" className="mb-3 flex flex-wrap gap-2">
        {Object.entries(VIEWS).map(([v, l]) => <Link key={v} href={link(v, status)} className={tab(view === v)} aria-current={view === v ? "page" : undefined}>{l}</Link>)}
      </nav>
      <nav aria-label="Filter by status" className="mb-6 flex flex-wrap gap-2">
        <Link href={link(view, "")} className={tab(!status)}>Any status</Link>
        {SHOOT_STATUSES.map((s) => <Link key={s} href={link(view, s)} className={tab(status === s)}>{STATUS_LABEL[s]}</Link>)}
      </nav>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[720px]">
          <thead className="border-b border-line"><tr><th className={th}>Date</th><th className={th}>Client</th><th className={th}>Team</th><th className={th}>Status</th><th className={th}>Payment</th></tr></thead>
          <tbody className="divide-y divide-line">
            {(shoots ?? []).map((s) => (
              <tr key={s.id} className="hover:bg-card-2">
                <td className={td}><Link href={`/shoots/${s.id}`} className="font-semibold hover:underline">{niceDate(s.shoot_date)}</Link><span className="block text-muted">{niceTime(s.start_time)}–{niceTime(s.end_time)}</span></td>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <td className={td}>{(s.clients as any)?.business_name}<span className="block text-muted">{s.title}</span></td>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <td className={td}>{s.shoot_staff.map((x: any) => x.profiles?.full_name).join(", ") || <span className="text-muted">Nobody yet</span>}</td>
                <td className={td}><StatusBadge status={s.status as ShootStatus} date={s.shoot_date} today={today} /></td>
                <td className={td}><Pill>{PAYMENT_LABEL[s.payment_status]}</Pill></td>
              </tr>
            ))}
            {(!shoots || shoots.length === 0) && <tr><td colSpan={5} className={`${td} text-muted`}>No shoots here.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
