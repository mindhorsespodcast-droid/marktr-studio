import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addDays, niceDate, todayIST } from "@/lib/format";
import { PRIORITY_LABEL, TASK_TYPE_LABEL } from "@/lib/tasks";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, input, label } from "@/components/ui";
import { saveTaskAction } from "./actions";

export type TaskValues = {
  id?: string; title?: string; client_id?: string | null; shoot_id?: string | null; editor_id?: string | null;
  deadline?: string | null; task_type?: string; priority?: string; description?: string | null; links?: string | null;
  idea_id?: string;
};

export async function TaskForm({ values }: { values: TaskValues }) {
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: clients }, { data: people }, { data: shoots }] = await Promise.all([
    supabase.from("clients").select("id, business_name").eq("is_active", true).order("business_name"),
    supabase.from("profiles").select("id, full_name, role").eq("is_active", true).order("full_name"),
    supabase.from("shoots").select("id, shoot_date, title, clients(business_name)").neq("status", "cancelled")
      .gte("shoot_date", addDays(today, -60)).lte("shoot_date", addDays(today, 30)).order("shoot_date", { ascending: false }),
  ]);
  const shootList = [...(shoots ?? [])];
  if (values.shoot_id && !shootList.some((s) => s.id === values.shoot_id)) {
    const { data } = await supabase.from("shoots").select("id, shoot_date, title, clients(business_name)").eq("id", values.shoot_id).maybeSingle();
    if (data) shootList.unshift(data);
  }

  return (
    <ActionForm action={saveTaskAction.bind(null, values.id ?? null)} className={`${card} grid gap-5 p-5 sm:grid-cols-2 sm:p-6`}>
      {values.idea_id && <input type="hidden" name="idea_id" value={values.idea_id} />}
      <div className="sm:col-span-2">
        <label htmlFor="title" className={label}>Task *</label>
        <input id="title" name="title" required defaultValue={values.title ?? ""} placeholder="e.g. Edit 3 reels from Tuesday's shoot" className={input} />
      </div>
      <div>
        <label htmlFor="client_id" className={label}>Client</label>
        <select id="client_id" name="client_id" defaultValue={values.client_id ?? ""} className={input}>
          <option value="">No client (internal)</option>
          {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="shoot_id" className={label}>From shoot (optional)</label>
        <select id="shoot_id" name="shoot_id" defaultValue={values.shoot_id ?? ""} className={input}>
          <option value="">Not from a shoot</option>
          {shootList.map((s) => <option key={s.id} value={s.id}>{s.clients?.business_name} · {niceDate(s.shoot_date, { year: false })}{s.title ? ` · ${s.title}` : ""}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="editor_id" className={label}>Assigned to</label>
        <select id="editor_id" name="editor_id" defaultValue={values.editor_id ?? ""} className={input}>
          <option value="">Not assigned yet</option>
          {(people ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="deadline" className={label}>Deadline</label>
        <input id="deadline" name="deadline" type="date" defaultValue={values.deadline ?? ""} className={input} />
      </div>
      <div>
        <label htmlFor="task_type" className={label}>Type</label>
        <select id="task_type" name="task_type" defaultValue={values.task_type ?? "edit"} className={input}>
          {Object.entries(TASK_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="priority" className={label}>Priority</label>
        <select id="priority" name="priority" defaultValue={values.priority ?? "normal"} className={input}>
          {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="description" className={label}>What to do</label>
        <textarea id="description" name="description" rows={4} defaultValue={values.description ?? ""} placeholder="Number of reels, length, music, text on screen, client notes..." className={input} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="links" className={label}>Footage / reference link</label>
        <input id="links" name="links" defaultValue={values.links ?? ""} placeholder="https://drive.google.com/..." className={input} />
      </div>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button className={btnPrimary}>{values.id ? "Save task" : "Create task"}</button>
        <Link href={values.id ? `/tasks/${values.id}` : "/tasks"} className={btnSecondary}>Cancel</Link>
      </div>
    </ActionForm>
  );
}
