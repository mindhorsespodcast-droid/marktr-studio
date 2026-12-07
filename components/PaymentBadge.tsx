import { PAYMENT_STATE_LABEL, type PaymentState } from "@/lib/money";

// Same colour rule as shoots: yellow = waiting, green = done, red = overdue.
const TONE: Record<PaymentState, string> = {
  unpaid: "border-pending/40 bg-pending/10 text-pending",
  part_paid: "border-pending/40 bg-pending/10 text-pending",
  paid: "border-shot/40 bg-shot/10 text-shot",
  overdue: "border-overdue/40 bg-overdue/10 text-overdue",
  draft: "border-line-strong bg-card-2 text-white",
  cancelled: "border-line bg-transparent text-muted line-through",
};

export function PaymentBadge({ state }: { state: PaymentState }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${TONE[state]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {PAYMENT_STATE_LABEL[state]}
    </span>
  );
}
