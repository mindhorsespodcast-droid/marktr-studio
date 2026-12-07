"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { friendlyDbError, text, num, type FormState } from "@/lib/forms";

function clientFields(fd: FormData) {
  const gst = text(fd, "gst_number")?.toUpperCase().replace(/\s/g, "") ?? null;
  return {
    business_name: text(fd, "business_name") ?? "",
    contact_person: text(fd, "contact_person"),
    phone: text(fd, "phone"),
    whatsapp: text(fd, "whatsapp"),
    email: text(fd, "email"),
    address: text(fd, "address"),
    city: text(fd, "city"),
    state: text(fd, "state"),
    gst_number: gst,
    notes: text(fd, "notes"),
    missed_shoots: fd.get("missed_shoots") === "expire" ? "expire" : "carry_forward",
    is_active: fd.get("is_active") !== "off",
  };
}

function validate(f: ReturnType<typeof clientFields>): string | null {
  if (!f.business_name) return "Please enter the business name.";
  if (f.gst_number && !/^[0-9]{2}[A-Z0-9]{13}$/.test(f.gst_number))
    return "That GST number doesn't look right. It should be 15 characters, like 27ABCDE1234F1Z5.";
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return "That email address doesn't look right.";
  return null;
}

export async function createClientAction(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const f = clientFields(fd);
  const problem = validate(f);
  if (problem) return { error: problem };
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").insert(f).select("id").single();
  if (error) return { error: friendlyDbError(error) };

  const packageId = text(fd, "package_id");
  if (packageId) {
    const { error: e2 } = await supabase.from("client_packages").insert({
      client_id: data.id,
      package_id: packageId,
      start_date: text(fd, "start_date") ?? undefined,
      monthly_price: text(fd, "monthly_price") ? num(fd, "monthly_price") : null,
    });
    if (e2) return { error: friendlyDbError(e2) };
  }
  revalidatePath("/clients");
  redirect(`/clients/${data.id}`);
}

export async function updateClientAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const f = clientFields(fd);
  const problem = validate(f);
  if (problem) return { error: problem };
  const supabase = await createClient();
  const { error } = await supabase.from("clients").update(f).eq("id", id);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`/clients/${id}`);
  redirect(`/clients/${id}`);
}

/** Put the client on a (new) package: closes the current one the day before. */
export async function changePackageAction(clientId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const packageId = text(fd, "package_id");
  const start = text(fd, "start_date");
  if (!packageId || !start) return { error: "Pick a package and a start date." };
  const supabase = await createClient();

  const { data: current } = await supabase
    .from("client_packages")
    .select("id, start_date")
    .eq("client_id", clientId)
    .is("end_date", null);
  for (const c of current ?? []) {
    if (c.start_date >= start) return { error: "The new package must start after the current one started." };
    const d = new Date(`${start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    await supabase.from("client_packages").update({ end_date: d.toISOString().slice(0, 10) }).eq("id", c.id);
  }
  const { error } = await supabase.from("client_packages").insert({
    client_id: clientId,
    package_id: packageId,
    start_date: start,
    monthly_price: text(fd, "monthly_price") ? num(fd, "monthly_price") : null,
    notes: text(fd, "notes"),
  });
  if (error) return { error: friendlyDbError(error) };
  revalidatePath(`/clients/${clientId}`);
  return { ok: "Package updated." };
}

export async function endPackageAction(clientId: string, cpId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  await supabase.from("client_packages").update({ end_date: today }).eq("id", cpId);
  revalidatePath(`/clients/${clientId}`);
}
