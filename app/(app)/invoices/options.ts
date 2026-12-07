import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/format";

export type BillClient = { id: string; business_name: string; state: string | null; package_name: string | null; package_price: number | null };
export type BillSettings = { gst_registered: boolean; gst_rate: number; state: string | null; payment_terms_days: number; default_sac: string | null };

/** Clients (with their current package, to fill the bill) and the GST settings. */
export async function billOptions() {
  const supabase = await createClient();
  const today = todayIST();
  const [{ data: clients }, { data: s }] = await Promise.all([
    supabase.from("clients").select("id, business_name, state, client_packages(start_date, end_date, monthly_price, packages(name, price))").eq("is_active", true).order("business_name"),
    supabase.from("agency_settings").select("gst_registered, gst_rate, state, payment_terms_days, default_sac").eq("id", 1).single(),
  ]);
  const list: BillClient[] = (clients ?? []).map((c) => {
    const cp = c.client_packages.find((p) => p.start_date <= today && (!p.end_date || p.end_date >= today));
    return {
      id: c.id, business_name: c.business_name, state: c.state,
      package_name: cp?.packages?.name ?? null,
      package_price: cp ? Number(cp.monthly_price ?? cp.packages?.price ?? 0) : null,
    };
  });
  const settings: BillSettings = {
    gst_registered: s?.gst_registered ?? false, gst_rate: Number(s?.gst_rate ?? 18), state: s?.state ?? null,
    payment_terms_days: s?.payment_terms_days ?? 7, default_sac: s?.default_sac ?? null,
  };
  return { clients: list, settings };
}
