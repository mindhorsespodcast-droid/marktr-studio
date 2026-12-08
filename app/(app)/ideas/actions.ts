"use server";

import { revalidatePath } from "next/cache";
import { getMe, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, text, type FormState } from "@/lib/forms";

const FORMATS = ["reel", "post", "story", "ad", "campaign", "other"];
const STATUSES = ["new", "approved", "planned", "used", "dropped"];

export async function addIdeaAction(_p: FormState, fd: FormData): Promise<FormState> {
  await getMe();
  const title = text(fd, "title");
  const format = String(fd.get("format") ?? "reel");
  const link = text(fd, "reference_link");
  if (!title) return { error: "Give the idea a short title." };
  if (!FORMATS.includes(format)) return { error: "Pick a format." };
  if (link && !/^https?:\/\/\S+$/i.test(link)) return { error: "The reference link should start with https://" };
  const supabase = await createClient();
  const { error } = await supabase.from("ideas").insert({
    title, details: text(fd, "details"), client_id: text(fd, "client_id"), format, reference_link: link,
  });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/ideas");
  return { ok: "Idea added. Thanks!" };
}

export async function setIdeaStatusAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const status = String(fd.get("status"));
  if (!STATUSES.includes(status)) return { error: "Pick a status." };
  const supabase = await createClient();
  const { error } = await supabase.from("ideas").update({ status }).eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/ideas");
  return {};
}

export async function deleteIdeaAction(id: string): Promise<FormState> {
  await getMe();
  const supabase = await createClient();
  const { error, count } = await supabase.from("ideas").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  if (!count) return { error: "You can only remove your own ideas while they're still New." };
  revalidatePath("/ideas");
  return {};
}
