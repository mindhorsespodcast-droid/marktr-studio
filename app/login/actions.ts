"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export type LoginState = { error?: string; email?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!isSupabaseConfigured) {
    return { email, error: "The app isn't connected to Supabase yet. Fill in .env.local (see README, step 3) and restart." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { email, error: "Please enter a valid email address." };
  if (!password) return { email, error: "Please enter your password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials")
      return { email, error: "That email and password don't match. Ask the owner to reset it if you've forgotten." };
    if (error.code === "over_request_rate_limit")
      return { email, error: "Too many attempts. Please wait a minute and try again." };
    if (error.message?.toLowerCase().includes("fetch"))
      return { email, error: "We couldn't reach the login service. Check your internet connection." };
    return { email, error: "Something went wrong. Please try again in a moment." };
  }
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
