"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, getMe } from "@/lib/auth";
import { friendlyDbError, text } from "@/lib/forms";
import { SHOOT_STATUSES, type ShootStatus } from "@/lib/status";
import type { Database } from "@/lib/database.types";

type PaymentStatus = Database["public"]["Enums"]["shoot_payment_status"];

export type Conflict =
  | { kind: "staff" | "equipment"; name: string; shoot_id: string; client: string; start_time: string; end_time: string }
  | { kind: "leave"; name: string; from_date: string; to_date: string; half_day: boolean; status: "requested" | "approved" | "rejected" };
export type ShootFormState = { error?: string; conflicts?: Conflict[] };

export async function saveShootAction(id: string | null, _p: ShootFormState, fd: FormData): Promise<ShootFormState> {
  await requireAdmin();
  const f = {
    client_id: text(fd, "client_id"),
    shoot_date: text(fd, "shoot_date"),
    start_time: text(fd, "start_time"),
    end_time: text(fd, "end_time"),
    location: text(fd, "location"),
    title: text(fd, "title"),
    brief: text(fd, "brief"),
    onsite_contact: text(fd, "onsite_contact"),
    payment_status: (text(fd, "payment_status") ?? "included_in_package") as PaymentStatus,
  };
  const staff = fd.getAll("staff").map(String);
  const equipment = fd.getAll("equipment").map(String);

  if (!f.client_id) return { error: "Please pick a client." };
  if (!f.shoot_date || !f.start_time || !f.end_time) return { error: "Please fill in the date, start time and end time." };
  if (f.end_time <= f.start_time) return { error: "End time must be after start time." };
  const row = { ...f, client_id: f.client_id, shoot_date: f.shoot_date, start_time: f.start_time, end_time: f.end_time };

  const supabase = await createClient();

  // Double booking: warn first, save only if they click "Book anyway".
  if (fd.get("confirm") !== "yes") {
    const { data: conflicts, error } = await supabase.rpc("booking_conflicts", {
      p_date: f.shoot_date, p_start: f.start_time, p_end: f.end_time,
      p_staff_ids: staff, p_equipment_ids: equipment, p_ignore_shoot: id ?? undefined,
    });
    if (error) return { error: friendlyDbError(error) };
    const { data: leave } = await supabase.rpc("leave_clashes", { p_date: f.shoot_date, p_staff_ids: staff });
    const all: Conflict[] = [
      ...((leave ?? []).map((l) => ({ kind: "leave" as const, ...l }))),
      ...((conflicts ?? []) as Conflict[]),
    ];
    if (all.length > 0) return { conflicts: all };
  }

  let shootId: string;
  if (id) {
    shootId = id;
    const { error } = await supabase.from("shoots").update(row).eq("id", id);
    if (error) return { error: friendlyDbError(error) };
    await supabase.from("shoot_staff").delete().eq("shoot_id", id);
    await supabase.from("shoot_equipment").delete().eq("shoot_id", id);
  } else {
    const { data, error } = await supabase.from("shoots").insert(row).select("id").single();
    if (error) return { error: friendlyDbError(error) };
    shootId = data.id;
  }
  if (staff.length) {
    const { error } = await supabase.from("shoot_staff").insert(staff.map((s) => ({ shoot_id: shootId, staff_id: s })));
    if (error) return { error: friendlyDbError(error) };
  }
  if (equipment.length) {
    const { error } = await supabase.from("shoot_equipment").insert(equipment.map((e) => ({ shoot_id: shootId, equipment_id: e })));
    if (error) return { error: friendlyDbError(error) };
  }

  // Let assigned staff know.
  if (!id && staff.length) {
    const { data: client } = await supabase.from("clients").select("business_name").eq("id", f.client_id).single();
    await notifyStaff(staff, `New shoot: ${client?.business_name} on ${f.shoot_date} at ${f.start_time}`, `/shoots/${shootId}`);
  }

  revalidatePath("/calendar");
  revalidatePath("/shoots");
  redirect(`/shoots/${shootId}`);
}

/** Notifications to other people go through the server's admin connection. */
async function notifyStaff(userIds: string[], message: string, link: string) {
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient().from("notifications").insert(userIds.map((user_id) => ({ user_id, message, link })));
  } catch {
    // Notifications are nice-to-have; never block saving a shoot.
  }
}

export async function setStatusAction(id: string, status: string) {
  await requireAdmin();
  if (!SHOOT_STATUSES.includes(status as ShootStatus)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("shoots").update({ status: status as ShootStatus }).eq("id", id);
  revalidatePath(`/shoots/${id}`);
  if (error) redirect(`/shoots/${id}?error=${encodeURIComponent(friendlyDbError(error))}`);
  redirect(`/shoots/${id}`);
}

export async function setPaymentStatusAction(id: string, fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("shoots").update({ payment_status: (text(fd, "payment_status") ?? "included_in_package") as PaymentStatus }).eq("id", id);
  revalidatePath(`/shoots/${id}`);
}

export async function markNotificationsReadAction() {
  const me = await getMe();
  const supabase = await createClient();
  await supabase.from("notifications").update({ is_read: true }).eq("user_id", me.id).eq("is_read", false);
  revalidatePath("/notifications");
}

export async function setStatusFromFormAction(id: string, fd: FormData) {
  await setStatusAction(id, String(fd.get("status") ?? ""));
}
