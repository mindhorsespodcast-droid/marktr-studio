"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, text, type FormState } from "@/lib/forms";

const REPEATS = ["none", "daily", "weekly", "monthly"];

export async function addReminderAction(_p: FormState, fd: FormData): Promise<FormState> {
  const me = await getMe();
  const message = text(fd, "message");
  const date = text(fd, "date");
  const time = text(fd, "time") ?? "09:00";
  const repeat = String(fd.get("repeat") ?? "none");
  const forUser = me.role === "staff" ? me.id : (text(fd, "for_user") ?? me.id);
  if (!message) return { error: "Write what you want to be reminded about." };
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Pick a date and time." };
  if (!REPEATS.includes(repeat)) return { error: "Pick how often to repeat." };
  const remindAt = new Date(`${date}T${time}:00+05:30`);
  if (repeat === "none" && remindAt.getTime() < Date.now() - 60_000) return { error: "That time has already passed. Pick a time in the future." };
  const supabase = await createClient();
  const { error } = await supabase.from("reminders").insert({
    message, remind_at: remindAt.toISOString(), repeat, for_user: forUser,
  });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/reminders");
  return { ok: "Reminder set. It will show in notifications (the bell) at that time." };
}

export async function deleteReminderAction(id: string): Promise<FormState> {
  await getMe();
  const supabase = await createClient();
  const { error, count } = await supabase.from("reminders").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  if (!count) return { error: "You can't remove this reminder." };
  revalidatePath("/reminders");
  return {};
}
