import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayIST } from "@/lib/format";
import { TASK_STATUSES, TASK_STATUS_LABEL, taskOverdue } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { TaskCard } from "@/components/TaskCard";
import { btnPrimary, btnSecondary, card, eyebrow, input, label } from "@/components/ui";

export const metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  await requireAdmin();
  const sp = await searchParams;
  const person = typeof sp.person === "string" ? sp.person : "";
  const client = typeof sp.client === "string" ? sp.client : "";
  const today = todayIST();
  const supabase = await createClient();

  let q = supabase.from("tasks")
    .select("id, title, status, deadline, priority, task_type, revision_count, client_id, editor_id, done_on, clients(business_name), editor:profiles!tasks_editor_id_fkey(full_name)")
    .or(`status.neq.done,done_on.gte.${addDays(today, -14)}`)
    .order("deadline", { ascending: true, nullsFirst: false });
  if (person === "none") q = q.is("editor_id", null);
  else if (person) q = q.eq("editor_id", person);
  if (client) q = q.eq("client_id", client);

  const [{ data: tasks }, { data: people }, { data: clients }, { data: pkgs }] = await Promise.all([
    q,
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("clients").select("id, business_name").eq("is_active", true).order("business_name"),
    supabase.from("client_packages").select("client_id, start_date, end_date, packages(revisions)").lte("start_date", today).or(`end_date.is.null,end_date.gte.${today}`),
  ]);
  const revisions = new Map((pkgs ?? []).map((p) => [p.client_id, p.packages?.revisions ?? null]));
  const list = (tasks ?? []).map((t) => ({ ...t, client_name: t.clients?.business_name, editor_name: t.editor?.full_name }));
  const overdue = list.filter((t) => taskOverdue(t, today)).length;
  const filtered = person || client;

  return (
    <>
      <PageHeader kicker="Editing & content" title="Tasks" actions={<Link href="/tasks/new" className={btnPrimary}>New task</Link>} />

      <form className="mb-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 sm:max-w-56">
          <label htmlFor="person" className={label}>Person</label>
          <select id="person" name="person" defaultValue={person} className={input}>
            <option value="">Everyone</option>
            <option value="none">Not assigned</option>
            {(people ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </div>
        <div className="min-w-0 flex-1 sm:max-w-56">
          <label htmlFor="client" className={label}>Client</label>
          <select id="client" name="client" defaultValue={client} className={input}>
            <option value="">All clients</option>
            {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
          </select>
        </div>
        <button className={btnSecondary}>Show</button>
        {filtered && <Link href="/tasks" className="min-h-11 px-2 py-3 text-sm text-muted underline">Clear</Link>}
      </form>

      {overdue > 0 && <p className="mb-6 text-sm font-semibold text-overdue">{overdue} task{overdue === 1 ? " is" : "s are"} past the deadline.</p>}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {TASK_STATUSES.map((s) => {
          const col = list.filter((t) => t.status === s);
          return (
            <section key={s} aria-labelledby={`col-${s}`} className={`${card} p-3 sm:p-4`}>
              <h2 id={`col-${s}`} className={`${eyebrow} mb-3 flex items-center justify-between px-1`}>
                <span>{TASK_STATUS_LABEL[s]}</span><span className="text-white">{col.length}</span>
              </h2>
              <ul className="space-y-3">
                {col.map((t) => (
                  <li key={t.id}><TaskCard t={t} today={today} revisionsAllowed={t.client_id ? revisions.get(t.client_id) : null} /></li>
                ))}
                {col.length === 0 && <li className="px-1 py-4 text-sm text-muted">{s === "done" ? "Nothing done in the last 14 days." : "Nothing here."}</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted">Done shows the last 14 days. Editing tasks are created automatically when a shoot is marked as Shot.</p>
    </>
  );
}
