import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "manager" | "staff";
export type Me = { id: string; full_name: string; email: string; role: Role };

// Who is logged in (once per request). Logged out or deactivated -> login page.
export const getMe = cache(async (): Promise<Me> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims?.sub;
  if (!id) redirect("/login");
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .eq("id", id)
    .single();
  if (!data || !data.is_active) redirect("/auth/signout?off=1");
  return data as Me;
});

/** Screens for Owner + Manager. Staff are sent to their own shoots. */
export async function requireAdmin() {
  const me = await getMe();
  if (me.role === "staff") redirect("/my-shoots");
  return me;
}

/** Screens for the Owner only. */
export async function requireOwner() {
  const me = await getMe();
  if (me.role !== "owner") redirect("/");
  return me;
}
