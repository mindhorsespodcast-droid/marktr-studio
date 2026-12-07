import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { SettingsForm } from "./SettingsForm";
import { saveSettingsAction } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireOwner();
  const supabase = await createClient();
  const { data: s } = await supabase.from("agency_settings").select("*").eq("id", 1).single();
  return (
    <>
      <PageHeader kicker="Owner only" title="Settings" />
      {s ? <SettingsForm action={saveSettingsAction} s={s} /> : <p className="text-overdue">Couldn&apos;t load settings.</p>}
    </>
  );
}
