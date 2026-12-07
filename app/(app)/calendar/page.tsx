import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, todayIST } from "@/lib/format";
import { type ShootStatus } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { Legend, ShootChip } from "@/components/ShootChip";
import { StatusBadge } from "@/components/StatusBadge";
import { btnPrimary, btnSecondary, card, input } from "@/components/ui";

export const metadata = { title: "Shoot calendar" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthInfo(m: string) {
  const [y, mo] = m.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, mo - 1 + n, 1));
    return d.toISOString().slice(0, 7);
  };
  const label = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  return { y, mo, days, lead, prev: shift(-1), next: shift(1), label };
}

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayIST();
  const m = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : today.slice(0, 7);
  const staff = typeof sp.staff === "string" ? sp.staff : "";
  const info = monthInfo(m);
  const from = `${m}-01`;
  const to = `${m}-${String(info.days).padStart(2, "0")}`;

  const supabase = await createClient();
  let q = supabase
    .from("shoots")
    .select(`id, shoot_date, start_time, end_time, status, title, clients(business_name), shoot_staff${staff ? "!inner" : ""}(staff_id)`)
    .gte("shoot_date", from).lte("shoot_date", to)
    .order("shoot_date").order("start_time");
  if (staff) q = q.eq("shoot_staff.staff_id", staff);
  const [{ data: rows }, { data: people }] = await Promise.all([
    q,
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  const shoots = (rows ?? []).map((s) => ({
    id: s.id, shoot_date: s.shoot_date, start_time: s.start_time, end_time: s.end_time, title: s.title,
    status: s.status as ShootStatus,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    client: (s.clients as any)?.business_name ?? "",
  }));
  const byDay = new Map<string, typeof shoots>();
  for (const s of shoots) byDay.set(s.shoot_date, [...(byDay.get(s.shoot_date) ?? []), s]);

  const cells: (string | null)[] = [
    ...Array(info.lead).fill(null),
    ...Array.from({ length: info.days }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);
  const keep = staff ? `&staff=${staff}` : "";

  return (
    <>
      <PageHeader kicker="Shoot calendar" title={info.label}
        actions={<Link href="/shoots/new" className={btnPrimary}>Book shoot <span aria-hidden>↗</span></Link>} />

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Change month" className="flex gap-2">
          <Link href={`/calendar?m=${info.prev}${keep}`} className={btnSecondary} aria-label="Previous month">←</Link>
          <Link href={`/calendar?m=${today.slice(0, 7)}${keep}`} className={btnSecondary}>Today</Link>
          <Link href={`/calendar?m=${info.next}${keep}`} className={btnSecondary} aria-label="Next month">→</Link>
        </nav>
        <form className="flex gap-2">
          <input type="hidden" name="m" value={m} />
          <label htmlFor="staff" className="sr-only">Show shoots for</label>
          <select id="staff" name="staff" defaultValue={staff} className={input}>
            <option value="">Everyone</option>
            {(people ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
          <button className={btnSecondary}>Show</button>
        </form>
      </div>

      {/* Desktop/tablet: month grid */}
      <div className={`${card} hidden overflow-hidden md:block`}>
        <div className="grid grid-cols-7 border-b border-line">
          {WEEKDAYS.map((d) => <div key={d} className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const list = d ? byDay.get(d) ?? [] : [];
            const isToday = d === today;
            return (
              <div key={i} className={`min-h-28 border-b border-r border-line p-1.5 [&:nth-child(7n)]:border-r-0 ${d ? "" : "bg-bg/60"}`}>
                {d && (
                  <>
                    <Link href={`/shoots/new?date=${d}`} title="Book a shoot on this day"
                      className={`mb-1 inline-flex size-7 items-center justify-center rounded-full text-xs font-bold hover:bg-card-2 ${isToday ? "bg-white text-black hover:bg-white" : "text-muted"}`}>
                      {Number(d.slice(8))}
                    </Link>
                    <div className="space-y-0.5">{list.map((s) => <ShootChip key={s.id} s={s} today={today} />)}</div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Phone: list by day */}
      <div className="space-y-3 md:hidden">
        {[...byDay.entries()].map(([d, list]) => (
          <section key={d} className={`${card} p-4`}>
            <h2 className={`mb-3 text-sm font-bold ${d === today ? "" : "text-muted"}`}>{d === today ? "Today · " : ""}{niceDate(d, { year: false })}</h2>
            <ul className="space-y-3">
              {list.map((s) => (
                <li key={s.id}>
                  <Link href={`/shoots/${s.id}`} className="flex min-h-11 items-center justify-between gap-3">
                    <span><span className="block font-semibold">{s.client}</span><span className="text-sm text-muted">{s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}{s.title ? ` · ${s.title}` : ""}</span></span>
                    <StatusBadge status={s.status} date={s.shoot_date} today={today} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {byDay.size === 0 && <p className={`${card} p-6 text-sm text-muted`}>No shoots this month.</p>}
      </div>

      <div className="mt-4"><Legend /></div>
    </>
  );
}
