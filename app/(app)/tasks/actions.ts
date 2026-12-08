"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMe, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, num, text, type FormState } from "@/lib/forms";
import { TASK_STATUSES, type TaskStatus } from "@/lib/tasks";

const refresh = () => revalidatePath("/", "layout");
const TYPES = ["edit", "post", "design", "other"];
const PRIORITIES = ["normal", "high", "urgent"];

export async function saveTaskAction(id: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const row = {
    title: text(fd, "title") ?? "",
    client_id: text(fd, "client_id"),
    shoot_id: text(fd, "shoot_id"),
    editor_id: text(fd, "editor_id"),
    deadline: text(fd, "deadline"),
    task_type: String(fd.get("task_type") ?? "edit"),
    priority: String(fd.get("priority") ?? "normal"),
    description: text(fd, "description"),
    links: text(fd, "links"),
  };
  if (!row.title) return { error: "Please give the task a title." };
  if (!TYPES.includes(row.task_type) || !PRIORITIES.includes(row.priority)) return { error: "Pick a type and priority." };
  const supabase = await createClient();
  let taskId = id;
  if (id) {
    const { error } = await supabase.from("tasks").update(row).eq("id", id);
    if (error) return { error: friendlyDbError(error) };
  } else {
    const { data, error } = await supabase.from("tasks").insert(row).select("id").single();
    if (error) return { error: friendlyDbError(error) };
    taskId = data.id;
    const ideaId = text(fd, "idea_id");
    if (ideaId) await supabase.from("ideas").update({ task_id: taskId, status: "planned" }).eq("id", ideaId);
  }
  refresh();
  redirect(`/tasks/${taskId}`);
}

export async function deleteTaskAction(id: string): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  refresh();
  redirect("/tasks");
}

export async function moveTaskAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await getMe();
  const status = String(fd.get("status")) as TaskStatus;
  if (!TASK_STATUSES.includes(status)) return { error: "Pick a status." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("move_task", { p_task: id, p_status: status, p_note: text(fd, "note") ?? undefined });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return {};
}

export async function sendBackAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_back_task", { p_task: id, p_note: text(fd, "note") ?? "" });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Sent back for changes." };
}

export async function completeTaskAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const count = (k: string) => Math.round(num(fd, k));
  const counts = { p_reels: count("reels"), p_videos: count("videos"), p_photos: count("photos"), p_posts: count("posts") };
  if (Object.values(counts).some((v) => !Number.isFinite(v) || v < 0)) return { error: "Delivered numbers can't be negative." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_task", { p_task: id, ...counts, p_final_link: text(fd, "final_link") ?? undefined });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return {};
}

export async function setTaskLinkAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await getMe();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_link", { p_task: id, p_final_link: text(fd, "final_link") ?? "" });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Link saved." };
}

export async function addCommentAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await getMe();
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_task_comment", { p_task: id, p_body: text(fd, "body") ?? "" });
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { ok: "Comment added." };
}

export async function deliverShootAction(shootId: string): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { data: s } = await supabase.from("shoots").select("status").eq("id", shootId).single();
  // Walk through the steps so the shoot history stays complete.
  const steps = ["shot", "editing", "client_review", "delivered"] as const;
  let i = steps.indexOf((s?.status ?? "") as (typeof steps)[number]);
  if (i < 0) return { error: "This shoot hasn't been marked as Shot yet." };
  while (i < steps.length - 1) {
    i++;
    const { error } = await supabase.from("shoots").update({ status: steps[i] }).eq("id", shootId);
    if (error) return { error: friendlyDbError(error) };
  }
  refresh();
  return { ok: "Shoot marked as Delivered." };
}
