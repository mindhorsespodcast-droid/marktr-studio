import Link from "next/link";
import { niceTime } from "@/lib/format";
import { statusTone, type ShootStatus } from "@/lib/status";

const DOT: Record<string, string> = {
  pending: "bg-pending", shot: "bg-shot", overdue: "bg-overdue", neutral: "bg-white", muted: "bg-neutral-600",
};

export function ShootChip({ s, today }: { s: { id: string; start_time: string; status: ShootStatus; shoot_date: string; client: string }; today: string }) {
  const tone = statusTone(s.status, s.shoot_date, today);
  return (
    <Link href={`/shoots/${s.id}`} className={`block rounded px-1.5 py-1 text-xs leading-snug hover:bg-card-2 ${tone === "muted" ? "text-muted line-through" : ""}`}>
      <span className="flex items-center gap-1.5 text-muted">
        <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${DOT[tone]}`} />
        {niceTime(s.start_time).replace(":00", "")}
      </span>
      <span className="line-clamp-2 font-semibold">{s.client}</span>
    </Link>
  );
}

export function Legend() {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted" aria-label="Colour key">
      {[["bg-pending", "Pending"], ["bg-shot", "Shot"], ["bg-white", "Editing / Review / Delivered"], ["bg-overdue", "Overdue"]].map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${c}`} />{l}</li>
      ))}
    </ul>
  );
}
