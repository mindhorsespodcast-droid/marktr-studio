import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, niceStamp, todayIST } from "@/lib/format";
import { EDIT_KINDS, PRIORITY_LABEL, TASK_STATUS_LABEL, TASK_TYPE_LABEL, taskOverdue, type EditRow, type TaskStatus } from "@/lib/tasks";
import { STATUS_LABEL, type ShootStatus } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/ActionForm";
import { btnDanger, btnPrimary, btnSecondary, card, eyebrow, h2, input, label } from "@/components/ui";
import {
  addCommentAction, completeTaskAction, deleteTaskAction, deliverShootAction, moveTaskAction, sendBackAction, setTaskLinkAction,
} from "../actions";

export const metadata = { title: "Task" };

type Task = {
  id: string; title: string; description: string | null; task_type: string; priority: string; status: string;
  deadline: string | null; links: string | null; final_link: string | null; revision_count: number;
  shoot_id: string | null; client_name: string | null; editor_name?: string | null; editor_id?: string | null;
  client_id?: string | null; done_on: string | null;
  delivered?: Record<string, number>;
};

export default async function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  const me = await getMe();
  const isAdmin = me.role !== "staff";
  const { id } = await params;
  const today = todayIST();
  const supabase = await createClient();

  let task: Task | null = null;
  if (isAdmin) {
    const { data } = await supabase.from("tasks")
      .select("*, clients(business_name), editor:profiles!tasks_editor_id_fkey(full_name)").eq("id", id).maybeSingle();
    if (data) task = {
      ...data, client_name: data.clients?.business_name ?? null, editor_name: data.editor?.full_name ?? null,
      delivered: { reels: data.delivered_reels, videos: data.delivered_videos, photos: data.delivered_photos, posts: data.delivered_posts },
    };
  }
  if (!task) {
    const { data } = await supabase.from("my_tasks").select("*").eq("id", id).maybeSingle();
    if (data) task = { ...(data as unknown as Task), editor_id: me.id, editor_name: me.full_name };
  }
  if (!task) notFound();
  const mine = task.editor_id === me.id;

  const [{ data: comments }, { data: log }, shootRes, pkgRes, editsRes] = await Promise.all([
    supabase.from("task_comments").select("id, body, created_at, profiles(full_name)").eq("task_id", id).order("created_at"),
    supabase.from("task_log").select("id, from_status, to_status, note, changed_at, profiles(full_name)").eq("task_id", id).order("id"),
    task.shoot_id
      ? isAdmin
        ? supabase.from("shoots").select("id, status, shoot_date").eq("id", task.shoot_id).maybeSingle()
        : supabase.from("my_shoots").select("id, status, shoot_date").eq("id", task.shoot_id).maybeSingle()
      : Promise.resolve({ data: null }),
    isAdmin && task.client_id
      ? supabase.from("client_packages").select("packages(revisions, name)").eq("client_id", task.client_id).lte("start_date", today)
          .or(`end_date.is.null,end_date.gte.${today}`).order("start_date", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
    isAdmin && task.client_id
      ? supabase.rpc("client_edit_summary", { p_month: `${today.slice(0, 7)}-01` })
      : Promise.resolve({ data: [] }),
  ]);
  const shoot = shootRes.data as { id: string; status: string; shoot_date: string } | null;
  const revisionsAllowed = (pkgRes.data as { packages: { revisions: number } | null } | null)?.packages?.revisions ?? null;
  const edits = ((editsRes.data ?? []) as EditRow[]).filter((r) => r.client_id === task.client_id);
  const overdue = taskOverdue(task, today);
  const status = task.status as TaskStatus;

  const detail = (k: string, v: React.ReactNode) => (
    <div><dt className={eyebrow}>{k}</dt><dd className="mt-1 break-words text-sm">{v || <span className="text-muted">—</span>}</dd></div>
  );
  const linkify = (v: string | null) => v && /^https?:\/\//.test(v) ? <a href={v} target="_blank" rel="noreferrer" className="break-all underline">{v}</a> : v;

  return (
    <>
      <PageHeader
        kicker={`${TASK_TYPE_LABEL[task.task_type] ?? "Task"}${task.client_name ? ` · ${task.client_name}` : ""}`}
        title={task.title}
        actions={isAdmin ? <>
          <Link href={`/tasks/${id}/edit`} className={btnSecondary}>Edit</Link>
          <Link href="/tasks" className={btnSecondary}>Board</Link>
        </> : <Link href="/my-tasks" className={btnSecondary}>My tasks</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={`${card} p-5 sm:p-6`}>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${status === "done" ? "border-shot/40 bg-shot/10 text-shot" : overdue ? "border-overdue/40 bg-overdue/10 text-overdue" : "border-line-strong"}`}>
                {overdue ? "Overdue · " : ""}{TASK_STATUS_LABEL[status]}
              </span>
              {task.priority !== "normal" && <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-black">{PRIORITY_LABEL[task.priority]}</span>}
            </div>
            <dl className="grid gap-5 sm:grid-cols-2">
              {detail("Assigned to", task.editor_name ?? "Not assigned yet")}
              {detail("Deadline", task.deadline ? niceDate(task.deadline) : null)}
              {detail("Revisions", `${task.revision_count}${revisionsAllowed != null ? ` of ${revisionsAllowed} in the package` : ""}`)}
              {detail("From shoot", shoot ? <Link href={`/shoots/${shoot.id}`} className="underline">{niceDate(shoot.shoot_date)} · {STATUS_LABEL[shoot.status as ShootStatus]}</Link> : null)}
              <div className="sm:col-span-2">{detail("What to do", task.description && <span className="whitespace-pre-line">{task.description}</span>)}</div>
              {detail("Footage / reference", linkify(task.links))}
              {detail("Final link", linkify(task.final_link))}
              {status === "done" && task.delivered && detail("Delivered",
                EDIT_KINDS.filter((k) => task.delivered![k.key]).map((k) => `${task.delivered![k.key]} ${k.short.toLowerCase()}`).join(", ") || "Not counted against edits")}
              {status === "done" && detail("Approved on", task.done_on ? niceDate(task.done_on) : null)}
            </dl>
            {revisionsAllowed != null && task.revision_count > revisionsAllowed && (
              <p className="mt-5 rounded-md border border-pending/40 bg-pending/10 px-4 py-3 text-sm text-pending">
                ⚠ {task.revision_count} revisions so far: more than the {revisionsAllowed} in the client&apos;s package. You may want to charge for extra changes.
              </p>
            )}
          </section>

          {/* ---------- Comments ---------- */}
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className={`${h2} mb-4`}>Comments</h2>
            <ul className="mb-5 space-y-4">
              {(comments ?? []).map((c) => (
                <li key={c.id} className="text-sm">
                  <p className="text-xs text-muted"><b className="text-white">{c.profiles?.full_name}</b> · {niceStamp(c.created_at)}</p>
                  <p className="mt-1 whitespace-pre-line break-words">{c.body}</p>
                </li>
              ))}
              {!comments?.length && <li className="text-sm text-muted">No comments yet.</li>}
            </ul>
            <ActionForm action={addCommentAction.bind(null, id)} reset className="space-y-3">
              <label htmlFor="body" className="sr-only">Add a comment</label>
              <textarea id="body" name="body" rows={2} required placeholder="Write a comment..." className={input} />
              <button className={btnSecondary}>Add comment</button>
            </ActionForm>
          </section>

          {/* ---------- History ---------- */}
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className={`${h2} mb-4`}>History</h2>
            <ol className="space-y-2 text-sm">
              {(log ?? []).map((l) => (
                <li key={l.id} className="text-muted">
                  <span className="text-white">{l.from_status ? `${TASK_STATUS_LABEL[l.from_status as TaskStatus]} → ` : "Created as "}{TASK_STATUS_LABEL[l.to_status as TaskStatus]}</span>
                  {l.note ? ` · ${l.note}` : ""} · {l.profiles?.full_name ?? "Automatic"} · {niceStamp(l.changed_at)}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ---------- Actions ---------- */}
        <div className="space-y-6">
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className={`${h2} mb-4`}>Next step</h2>
            {status !== "done" && (mine || isAdmin) && (
              <ActionForm action={moveTaskAction.bind(null, id)} className="flex flex-wrap gap-2">
                {status === "todo" && <button name="status" value="in_progress" className={btnPrimary}>Start working</button>}
                {status === "in_progress" && <button name="status" value="in_review" className={mine && !isAdmin ? btnPrimary : btnSecondary}>Send for review</button>}
                {status === "in_review" && <button name="status" value="in_progress" className={btnSecondary}>Back to In progress</button>}
                {status === "in_progress" && <button name="status" value="todo" className={btnSecondary}>Back to To do</button>}
              </ActionForm>
            )}
            {!isAdmin && status === "in_review" && <p className="mt-3 text-sm text-muted">Waiting for the owner or manager to approve it.</p>}
            {!isAdmin && status === "done" && <p className="text-sm text-muted">Approved. Nothing more to do.</p>}

            {isAdmin && status !== "done" && (
              <>
                <ActionForm action={completeTaskAction.bind(null, id)} className="mt-5 space-y-3 border-t border-line pt-5"
                  confirm="Approve this task as Done?">
                  <p className={eyebrow}>Approve as Done</p>
                  <p className="text-sm text-muted">What was delivered? This counts against the client&apos;s edits this month.</p>
                  <div className="grid grid-cols-2 gap-3">
                    {EDIT_KINDS.map((k) => {
                      const row = edits.find((e) => e.kind === k.key);
                      return (
                        <div key={k.key}>
                          <label htmlFor={`d-${k.key}`} className={label}>{k.label}</label>
                          <input id={`d-${k.key}`} name={k.key} type="number" min={0} inputMode="numeric" defaultValue={0} className={input} />
                          {row && <p className="mt-1 text-xs text-muted">{row.remaining} left this month</p>}
                        </div>
                      );
                    })}
                  </div>
                  <div>
                    <label htmlFor="done_link" className={label}>Final link</label>
                    <input id="done_link" name="final_link" defaultValue={task.final_link ?? ""} placeholder="https://..." className={input} />
                  </div>
                  <button className={btnPrimary}>Approve as Done</button>
                </ActionForm>

                <ActionForm action={sendBackAction.bind(null, id)} reset className="mt-5 space-y-3 border-t border-line pt-5">
                  <p className={eyebrow}>Client wants changes</p>
                  <label htmlFor="sb_note" className="sr-only">What needs to change</label>
                  <textarea id="sb_note" name="note" rows={2} required placeholder="What needs to change?" className={input} />
                  <button className={btnSecondary}>Send back (revision {task.revision_count + 1}{revisionsAllowed != null ? ` of ${revisionsAllowed}` : ""})</button>
                </ActionForm>
              </>
            )}

            {isAdmin && status === "done" && (
              <div className="space-y-4">
                {shoot && shoot.status !== "delivered" && shoot.status !== "cancelled" && shoot.status !== "pending" && (
                  <ActionForm action={deliverShootAction.bind(null, shoot.id)} confirm="Mark the shoot as Delivered to the client?">
                    <p className="mb-3 text-sm text-muted">The shoot is still at <b className="text-white">{STATUS_LABEL[shoot.status as ShootStatus]}</b> because it has other tasks open. It moves to Delivered by itself when they&apos;re all Done, or you can deliver it now.</p>
                    <button className={btnPrimary}>Mark shoot as Delivered</button>
                  </ActionForm>
                )}
                {shoot?.status === "delivered" && <p className="text-sm text-muted">The shoot is <b className="text-white">Delivered</b>.</p>}
                <ActionForm action={moveTaskAction.bind(null, id)} confirm="Reopen this task? What was delivered will no longer count against the client's edits.">
                  <button name="status" value="in_progress" className={btnSecondary}>Reopen task</button>
                </ActionForm>
              </div>
            )}
          </section>

          {(mine || isAdmin) && status !== "done" && (
            <section className={`${card} p-5 sm:p-6`}>
              <h2 className={`${h2} mb-4`}>Final link</h2>
              <ActionForm action={setTaskLinkAction.bind(null, id)} className="space-y-3">
                <label htmlFor="final_link" className="sr-only">Final link</label>
                <input id="final_link" name="final_link" defaultValue={task.final_link ?? ""} placeholder="https://drive.google.com/..." className={input} />
                <button className={btnSecondary}>Save link</button>
              </ActionForm>
            </section>
          )}

          {isAdmin && (
            <ActionForm action={deleteTaskAction.bind(null, id)} confirm="Delete this task completely? This can't be undone.">
              <button className={btnDanger}>Delete task</button>
            </ActionForm>
          )}
        </div>
      </div>
    </>
  );
}
