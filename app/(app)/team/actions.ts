"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { text, type FormState } from "@/lib/forms";

type Role = "owner" | "manager" | "staff";
const ROLES: string[] = ["owner", "manager", "staff"];

export async function addPersonAction(_p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const full_name = text(fd, "full_name");
  const email = text(fd, "email")?.toLowerCase();
  const role = String(fd.get("role") ?? "staff");
  const password = String(fd.get("password") ?? "");
  if (!full_name) return { error: "Please enter their name." };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };
  if (!ROLES.includes(role) || role === "owner") return { error: "Pick Manager or Staff." };
  if (password.length < 8) return { error: "The temporary password must be at least 8 characters." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name, role }, app_metadata: { invited: true },
  });
  if (error) {
    if (error.code === "email_exists" || /already/i.test(error.message)) return { error: "Someone with this email already has an account." };
    if (error.code === "weak_password") return { error: "Please choose a stronger password." };
    return { error: "Couldn't create the login. Please try again." };
  }
  // Save name, phone and role, and switch the login on (made by the Owner, so it is trusted).
  await admin.from("profiles").update({ full_name, role: role as Role, phone: text(fd, "phone"), is_active: true }).eq("id", data.user.id);
  revalidatePath("/team");
  return { ok: `${full_name} can now log in with ${email} and the temporary password. Share it with them privately.` };
}

export async function setRoleAction(id: string, fd: FormData) {
  await requireOwner();
  const role = String(fd.get("role"));
  if (!ROLES.includes(role)) return;
  const supabase = await createClient(); // runs as the owner: database rules double-check
  await supabase.from("profiles").update({ role: role as Role }).eq("id", id);
  revalidatePath("/team");
}

export async function setActiveAction(id: string, active: boolean) {
  const me = await requireOwner();
  if (id === me.id) return;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id);
  if (!error) {
    // Also block/unblock the login itself.
    await createAdminClient().auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  }
  revalidatePath("/team");
}

export async function resetPasswordAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "At least 8 characters." };
  const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
  if (error) return { error: "Couldn't change the password. Please try again." };
  return { ok: "Password changed. Share it with them privately." };
}
