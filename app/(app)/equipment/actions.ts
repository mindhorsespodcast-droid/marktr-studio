"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { friendlyDbError, text, type FormState } from "@/lib/forms";

export async function addEquipmentAction(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = text(fd, "name");
  if (!name) return { error: "Please enter a name." };
  const supabase = await createClient();
  const { error } = await supabase.from("equipment").insert({
    name, category: text(fd, "category"), serial_no: text(fd, "serial_no"), notes: text(fd, "notes"),
  });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/equipment");
  return { ok: `${name} added.` };
}

export async function toggleEquipmentAction(id: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("equipment").update({ is_active: active }).eq("id", id);
  revalidatePath("/equipment");
}
