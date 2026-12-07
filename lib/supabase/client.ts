"use client";
import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

// Used in the browser only for uploading bill photos straight to storage.
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseKey);
}
