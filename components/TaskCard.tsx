import Link from "next/link";
import { niceDate } from "@/lib/format";
import { PRIORITY_LABEL, TASK_STATUS_LABEL, TASK_TYPE_LABEL, taskOverdue, type TaskStatus } from "@/lib/tasks";

export type TaskCardData = {
  id: string; title: string; status: string; deadline: string | null; priority: string; task_type: string;
  revision_count: number; client_name?: string | null; editor_name?: string | null;
};

export function TaskCard({ t, today, revisionsAllowed, showStatus = false }: {
  t: TaskCardData; today: string; revisionsAllowed?: number | null; showStatus?: boolean;
}) {
  const overdue = taskOverdue(t, today);
  const overRevisions = revisionsAllowed != null && t.revision_count > revisionsAllowed;
  return (
    <Link href={`/tasks/${t.id}`}
      className={`block rounded-lg border bg-card p-4 transition hover:border-white ${overdue ? "border-overdue/60" : "border-line"}`}>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{TASK_TYPE_LABEL[t.task_type] ?? t.task_type}</span>
        {t.priority !== "normal" && (
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${t.priority === "urgent" ? "bg-white text-black" : "border border-white text-white"}`}>
            {PRIORITY_LABEL[t.priority]}
          </span>
        )}
        {showStatus && <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]">{TASK_STATUS_LABEL[t.status as TaskStatus]}</span>}
      </div>
      <p className="font-semibold leading-snug">{t.title}</p>
      {t.client_name && <p className="mt-1 text-sm text-muted">{t.client_name}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted">{t.editor_name ?? "Not assigned"}</span>
        {t.deadline && (
          <span className={overdue ? "font-bold text-overdue" : "text-muted"}>
            {overdue ? "Overdue · " : t.status === "done" ? "" : "Due "}{niceDate(t.deadline, { year: false, weekday: false })}
          </span>
        )}
      </div>
      {t.revision_count > 0 && (
        <p className={`mt-2 text-xs ${overRevisions ? "font-bold text-pending" : "text-muted"}`}>
          {overRevisions ? "⚠ " : ""}Revisions: {t.revision_count}{revisionsAllowed != null ? ` of ${revisionsAllowed}` : ""}
          {overRevisions ? " (more than the package allows)" : ""}
        </p>
      )}
    </Link>
  );
}
