"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, num, text, type FormState } from "@/lib/forms";

const isDate = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export async function requestLeaveAction(_p: FormState, fd: FormData): Promise<FormState> {
  await getMe();
  const from = text(fd, "from_date");
  const to = text(fd, "to_date") ?? from;
  if (!isDate(from) || !isDate(to)) return { error: "Please pick the leave dates." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_leave", {
    p_from: from, p_to: to, p_half_day: fd.get("half_day") === "on", p_reason: text(fd, "reason") ?? undefined,
  });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/", "layout");
  return { ok: "Leave request sent to the owner." };
}

export async function cancelLeaveAction(id: string): Promise<FormState> {
  await getMe();
  const supabase = await createClient();
  const { error, count } = await supabase.from("leaves").delete({ count: "exact" }).eq("id", id).eq("status", "requested");
  if (error) return { error: friendlyDbError(error) };
  if (!count) return { error: "This leave was already decided, so it can't be cancelled here. Ask the owner." };
  revalidatePath("/", "layout");
  return {};
}

export async function claimOvertimeAction(_p: FormState, fd: FormData): Promise<FormState> {
  await getMe();
  const date = text(fd, "work_date");
  const hours = num(fd, "hours", NaN);
  if (!isDate(date)) return { error: "Please pick the date." };
  if (!Number.isFinite(hours) || hours <= 0) return { error: "Please enter the extra hours (for example 1.5)." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("claim_overtime", {
    p_work_date: date, p_hours: hours, p_reason: text(fd, "reason") ?? "", p_shoot_id: text(fd, "shoot_id") ?? undefined,
  });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/", "layout");
  return { ok: "Overtime claim sent to the owner." };
}

export async function withdrawOvertimeAction(id: string): Promise<FormState> {
  await getMe();
  const supabase = await createClient();
  const { error, count } = await supabase.from("overtime").delete({ count: "exact" }).eq("id", id).eq("status", "waiting");
  if (error) return { error: friendlyDbError(error) };
  if (!count) return { error: "This was already decided, so it can't be withdrawn." };
  revalidatePath("/", "layout");
  return {};
}
