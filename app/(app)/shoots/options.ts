import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Lists for the booking form: active clients, active team members, active equipment. */
export async function shootFormOptions() {
  const supabase = await createClient();
  const [{ data: clients }, { data: people }, { data: gear }] = await Promise.all([
    supabase.from("clients").select("id, business_name, address, city, contact_person, phone").eq("is_active", true).order("business_name"),
    supabase.from("profiles").select("id, full_name, role").eq("is_active", true).order("full_name"),
    supabase.from("equipment").select("id, name, category").eq("is_active", true).order("category").order("name"),
  ]);
  return { clients: clients ?? [], people: people ?? [], gear: gear ?? [] };
}
