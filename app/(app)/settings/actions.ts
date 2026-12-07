"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, num, text, type FormState } from "@/lib/forms";

export async function saveSettingsAction(_p: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const gstRegistered = fd.get("gst_registered") === "on";
  const gst = text(fd, "gst_number")?.toUpperCase().replace(/\s/g, "") ?? null;
  if (gstRegistered && !gst) return { error: "Please enter your GST number, or switch off 'GST registered'." };
  if (gst && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gst)) return { error: "That GST number doesn't look right. It should be 15 characters, like 27ABCDE1234F1Z5." };
  const prefix = (text(fd, "invoice_prefix") ?? "MKT").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!prefix) return { error: "Bill number prefix can only use letters and numbers." };
  const supabase = await createClient();
  const { error } = await supabase.from("agency_settings").update({
    business_name: text(fd, "business_name") ?? "Marktr",
    tagline: text(fd, "tagline"),
    address: text(fd, "address"), city: text(fd, "city"), state: text(fd, "state"),
    phone: text(fd, "phone"), email: text(fd, "email"), website: text(fd, "website"),
    gst_registered: gstRegistered, gst_number: gst, gst_rate: num(fd, "gst_rate", 18),
    default_sac: text(fd, "default_sac"),
    bank_name: text(fd, "bank_name"), account_name: text(fd, "account_name"),
    account_number: text(fd, "account_number"), ifsc: text(fd, "ifsc")?.toUpperCase() ?? null,
    upi_id: text(fd, "upi_id"),
    invoice_prefix: prefix,
    payment_terms_days: Math.round(num(fd, "payment_terms_days", 7)),
    bill_footer: text(fd, "bill_footer"),
    updated_at: new Date().toISOString(),
  }).eq("id", 1);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/settings");
  return { ok: "Settings saved. New bills will use them." };
}
