import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, todayIST } from "@/lib/format";
import { LEAVE_LABEL, days, monthInfo, pickMonth } from "@/lib/pay";
import { PageHeader } from "@/components/PageHeader";
import { btnSecondary, card, eyebrow, h2 } from "@/components/ui";

export const metadata = { title: "Leave" };

export default async function LeavePage({ searchParams }: PageProps<"/leave">) {
  const me = await requireAdmin();
  const m = pickMonth((await searchParams).m);
  const mi = monthInfo(m);
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: leaves }, { data: people }] = await Promise.all([
    supabase.from("leaves").select("id, staff_id, from_date, to_date, half_day, reason, status")
      .neq("status", "rejected").lte("from_date", mi.last).gte("to_date", mi.first).order("from_date"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const name = (id: string) => people?.find((p) => p.id === id)?.full_name ?? "Someone";
  const onLeaveToday = (leaves ?? []).filter((l) => l.status === "approved" && l.from_date <= today && l.to_date >= today);

  // Day-by-day list for the month (only days with someone on leave)
  const byDay: { date: string; who: { name: string; half: boolean; waiting: boolean }[] }[] = [];
  for (let d = mi.first; d <= mi.last; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)) {
    const who = (leaves ?? []).filter((l) => l.from_date <= d && l.to_date >= d)
      .map((l) => ({ name: name(l.staff_id), half: l.half_day, waiting: l.status === "requested" }));
    if (who.length) byDay.push({ date: d, who });
  }

  return (
    <>
      <PageHeader kicker="Team leave" title="Leave" actions={me.role === "owner" ? <Link href="/approvals" className={btnSecondary}>Approvals</Link> : undefined} />
      <p className="-mt-4 mb-6 text-sm text-muted">
        The shoot calendar warns you if you book someone on their leave days.
        {me.role !== "owner" && " Only the owner can approve leave."}
      </p>

      {onLeaveToday.length > 0 && m === today.slice(0, 7) && (
        <p className="mb-6 rounded-md border border-line-strong bg-card-2 px-4 py-3 text-sm">
          On leave today: <b>{onLeaveToday.map((l) => `${name(l.staff_id)}${l.half_day ? " (half day)" : ""}`).join(", ")}</b>
        </p>
      )}

      <nav aria-label="Month" className="mb-6 flex flex-wrap items-center gap-2">
        <Link href={`/leave?m=${mi.prev}`} className={btnSecondary} aria-label="Previous month">←</Link>
        <p className="min-w-40 text-center text-lg font-extrabold uppercase tracking-tight">{mi.label}</p>
        <Link href={`/leave?m=${mi.next}`} className={btnSecondary} aria-label="Next month">→</Link>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>Day by day</h2>
          {!byDay.length ? <p className="text-sm text-muted">Nobody is on leave this month.</p> : (
            <ul className="divide-y divide-line text-sm">
              {byDay.map((d) => (
                <li key={d.date} className={`flex flex-wrap justify-between gap-2 py-3 ${d.date === today ? "font-bold" : ""}`}>
                  <span>{niceDate(d.date, { year: false })}</span>
                  <span className="text-right">
                    {d.who.map((w, i) => (
                      <span key={i} className={w.waiting ? "text-pending" : ""}>
                        {i > 0 && ", "}{w.name}{w.half ? " (½)" : ""}{w.waiting ? " (asked)" : ""}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>Requests and approved leave</h2>
          {!leaves?.length ? <p className="text-sm text-muted">None.</p> : (
            <ul className="divide-y divide-line text-sm">
              {leaves.map((l) => {
                const count = l.half_day ? 0.5 : (Date.parse(l.to_date) - Date.parse(l.from_date)) / 86400000 + 1;
                return (
                  <li key={l.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={eyebrow}>{name(l.staff_id)}</span>
                      <span className={l.status === "requested" ? "text-pending" : "text-muted"}>{LEAVE_LABEL[l.status]}</span>
                    </div>
                    <p className="font-semibold">{niceDate(l.from_date, { year: false })}{l.to_date !== l.from_date ? ` to ${niceDate(l.to_date, { year: false })}` : ""} · {days(count)}</p>
                    {l.reason && <p className="text-muted">{l.reason}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
