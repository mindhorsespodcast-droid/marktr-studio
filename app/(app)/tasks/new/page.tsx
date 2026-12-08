import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { TaskForm } from "../TaskForm";

export const metadata = { title: "New task" };

export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const values: Parameters<typeof TaskForm>[0]["values"] = { client_id: one("client"), shoot_id: one("shoot"), title: one("title") };
  // Turning an idea into a task
  const ideaId = one("idea");
  if (ideaId) {
    const supabase = await createClient();
    const { data: idea } = await supabase.from("ideas").select("id, title, details, client_id, reference_link").eq("id", ideaId).maybeSingle();
    if (idea) Object.assign(values, { idea_id: idea.id, title: idea.title, description: idea.details, client_id: idea.client_id, links: idea.reference_link });
  }
  return (
    <>
      <PageHeader kicker={ideaId ? "From an idea" : "Tasks"} title="New task" />
      <TaskForm values={values} />
    </>
  );
}
