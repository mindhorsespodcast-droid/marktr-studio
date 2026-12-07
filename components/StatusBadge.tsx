import { STATUS_LABEL, statusTone, type ShootStatus, type Tone } from "@/lib/status";

const TONE_CLASS: Record<Tone, string> = {
  pending: "border-pending/40 bg-pending/10 text-pending",
  shot: "border-shot/40 bg-shot/10 text-shot",
  overdue: "border-overdue/40 bg-overdue/10 text-overdue",
  neutral: "border-line-strong bg-card-2 text-white",
  muted: "border-line bg-transparent text-muted line-through",
};

export function StatusBadge({ status, date, today }: { status: ShootStatus; date: string; today: string }) {
  const tone = statusTone(status, date, today);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${TONE_CLASS[tone]}`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {tone === "overdue" ? "Overdue" : STATUS_LABEL[status]}
    </span>
  );
}

export function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line-strong px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
      {children}
    </span>
  );
}
