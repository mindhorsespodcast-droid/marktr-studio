import Link from "next/link";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, niceDate, niceTime, todayIST } from "@/lib/format";
import { type ShootStatus } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { btnPrimary, card, eyebrow, h2 } from "@/components/ui";

export const metadata = { title: "My shoots" };

type Row = {
  id: string; shoot_date: string; start_time: string; end_time: string; location: string | null; title: string | null;
  status: ShootStatus; client_name: string; team: string | null; equipment: string | null; onsite_contact: string | null;
};

export default async function MyShootsPage() {
  const me = await getMe();
  const today = todayIST();
  const supabase = await createClient();
  const { data } = await supabase.from("my_shoots").select("*")
    .gte("shoot_date", addDays(today, -45)).order("shoot_date").order("start_time");
  const rows = (data ?? []) as Row[];

  const overdue = rows.filter((s) => s.status === "pending" && s.shoot_date < today);
  const todays = rows.filter((s) => s.shoot_date === today && s.status !== "cancelled");
  const upcoming = rows.filter((s) => s.shoot_date > today && s.status !== "cancelled");
  const recent = rows.filter((s) => s.shoot_date < today && s.status !== "pending").reverse().slice(0, 8);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader kicker={`Hi ${me.full_name.replace(/^SAMPLE\s+/, "").split(" ")[0]}`} title="My shoots" />

      {overdue.length > 0 && (
        <Group title="Needs marking" note="These shoot dates have passed. Mark them as Shot.">
          {overdue.map((s) => <ShootCard key={s.id} s={s} today={today} big />)}
        </Group>
      )}
      <Group title="Today">
        {todays.length ? todays.map((s) => <ShootCard key={s.id} s={s} today={today} big />) : <Empty>No shoots today.</Empty>}
      </Group>
      <Group title="Coming up">
        {upcoming.length ? upcoming.map((s) => <ShootCard key={s.id} s={s} today={today} />) : <Empty>Nothing booked yet.</Empty>}
      </Group>
      {recent.length > 0 && <Group title="Recently done">{recent.map((s) => <ShootCard key={s.id} s={s} today={today} />)}</Group>}
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className={`${h2} mb-1`}>{title}</h2>
      {note && <p className="mb-3 text-sm text-muted">{note}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className={`${card} p-5 text-sm text-muted`}>{children}</p>;
}

function ShootCard({ s, today, big }: { s: Row; today: string; big?: boolean }) {
  return (
    <article className={`${card} p-5`}>
      <Link href={`/shoots/${s.id}`} className="block">
        <div className="mb-2 flex items-start justify-between gap-3">
          <p className={eyebrow}>{niceDate(s.shoot_date, { year: false })} · {niceTime(s.start_time)}–{niceTime(s.end_time)}</p>
          <StatusBadge status={s.status} date={s.shoot_date} today={today} />
        </div>
        <p className="text-xl font-extrabold uppercase tracking-tight">{s.client_name}</p>
        {s.title && <p className="text-sm">{s.title}</p>}
        {s.location && <p className="mt-2 text-sm text-muted">{s.location}</p>}
        {big && s.onsite_contact && <p className="text-sm text-muted">Contact: {s.onsite_contact}</p>}
        {big && s.equipment && <p className="text-sm text-muted">Gear: {s.equipment}</p>}
      </Link>
      {big && s.status === "pending" && (
        <Link href={`/shoots/${s.id}/mark-shot`} className={`${btnPrimary} mt-4 w-full`}>Mark as Shot <span aria-hidden>↗</span></Link>
      )}
    </article>
  );
}
