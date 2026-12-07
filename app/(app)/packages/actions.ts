"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { bool, friendlyDbError, num, text, type FormState } from "@/lib/forms";

function fields(fd: FormData) {
  return {
    name: text(fd, "name") ?? "",
    price: num(fd, "price"),
    shoots_per_month: Math.round(num(fd, "shoots_per_month")),
    deliverables: text(fd, "deliverables"),
    revisions: Math.round(num(fd, "revisions")),
  };
}

export async function savePackageAction(id: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const f = fields(fd);
  if (!f.name) return { error: "Please give the package a name." };
  if (f.price < 0 || f.shoots_per_month < 0 || f.revisions < 0) return { error: "Numbers can't be negative." };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("packages").update({ ...f, is_active: bool(fd, "is_active") }).eq("id", id)
    : await supabase.from("packages").insert(f);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/packages");
  if (id) redirect("/packages");
  return { ok: `"${f.name}" added.` };
}
