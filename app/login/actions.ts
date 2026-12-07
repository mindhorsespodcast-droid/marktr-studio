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
    const code = error.code ?? "";
    const msg = (error.message ?? "").toLowerCase();
    if (code === "invalid_credentials")
      return { email, error: "That email and password don't match. Ask the owner to reset it if you've forgotten." };
    if (code === "email_not_confirmed")
      return { email, error: "This login isn't confirmed yet. In Supabase open Authentication → Users, click this user and choose \"Confirm email\" (or delete it and add it again with \"Auto Confirm User\" ticked)." };
    if (code === "user_banned")
      return { email, error: "This login has been switched off. Please contact the owner." };
    if (code === "over_request_rate_limit")
      return { email, error: "Too many attempts. Please wait a minute and try again." };
    if (msg.includes("invalid api key") || msg.includes("no api key") || error.status === 401)
      return { email, error: "Setup problem: the Supabase key in Vercel is wrong. Re-copy NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from the Marktr Supabase project, then Redeploy." };
    if (error.status === 404 || msg.includes("not found"))
      return { email, error: "Setup problem: the Supabase URL in Vercel is wrong. It should look like https://abcdefgh.supabase.co with nothing after it. Fix it, then Redeploy." };
    if (msg.includes("database error"))
      return { email, error: "Setup problem: the Supabase database isn't fully set up. Run the two SQL files in the Marktr Supabase project, in order, then try again." };
    if (msg.includes("fetch") || msg.includes("network"))
      return { email, error: "We couldn't reach the login service. Check your internet connection, and that the Supabase URL in Vercel is correct." };
    // Show the technical code so the owner can pass it on.
    return { email, error: `Something went wrong logging in (code: ${code || error.status || "unknown"} - ${error.message}). Please send this message to whoever set up the app.` };
  }
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
