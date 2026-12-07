import { eyebrow, h1 } from "@/components/ui";

export function PageHeader({
  kicker,
  title,
  actions,
}: {
  kicker?: string;
  title: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {kicker && (
          <p className={`${eyebrow} mb-3 flex items-center gap-2`}>
            <span aria-hidden>✦</span>
            {kicker}
          </p>
        )}
        <h1 className={h1}>{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}
