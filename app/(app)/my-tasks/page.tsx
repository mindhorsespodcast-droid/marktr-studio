import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayIST } from "@/lib/format";
import { taskOverdue } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { TaskCard } from "@/components/TaskCard";
import { h2 } from "@/components/ui";

export const metadata = { title: "My tasks" };

export default async function MyTasksPage() {
  const me = await getMe();
  const today = todayIST();
  const supabase = await createClient();
  const { data } = await supabase.from("my_tasks").select("*")
    .or(`status.neq.done,done_on.gte.${addDays(today, -14)}`)
    .order("deadline", { ascending: true, nullsFirst: false });
  const tasks = (data ?? []).map((t) => ({ ...t, id: t.id!, title: t.title!, status: t.status!, priority: t.priority!, task_type: t.task_type!, revision_count: t.revision_count ?? 0, editor_name: me.full_name }));

  const open = tasks.filter((t) => t.status !== "done");
  const groups = [
    { title: "Overdue", items: open.filter((t) => taskOverdue(t, today)) },
    { title: "Changes needed", items: open.filter((t) => !taskOverdue(t, today) && t.status === "in_progress" && t.revision_count > 0) },
    { title: "Due today", items: open.filter((t) => t.deadline === today && !(t.status === "in_progress" && t.revision_count > 0)) },
    { title: "Coming up", items: open.filter((t) => t.status !== "in_review" && !taskOverdue(t, today) && t.deadline !== today && !(t.status === "in_progress" && t.revision_count > 0)) },
    { title: "Waiting for approval", items: open.filter((t) => t.status === "in_review" && !taskOverdue(t, today)) },
    { title: "Done (last 14 days)", items: tasks.filter((t) => t.status === "done") },
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader kicker="Your work" title="My tasks" />
      {tasks.length === 0 && <p className="text-sm text-muted">No tasks right now.</p>}
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.title} className="mb-8">
          <h2 className={`${h2} mb-3 ${g.title === "Overdue" ? "text-overdue" : ""}`}>{g.title} <span className="text-muted">({g.items.length})</span></h2>
          <ul className="space-y-3">
            {g.items.map((t) => <li key={t.id}><TaskCard t={t} today={today} showStatus /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
