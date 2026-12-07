import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { ClientForm } from "../ClientForm";
import { createClientAction } from "../actions";

export const metadata = { title: "Add client" };

export default async function NewClientPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: packages } = await supabase
    .from("packages").select("id, name, price, shoots_per_month").eq("is_active", true).order("price");
  return (
    <>
      <PageHeader kicker="Clients" title="Add client" />
      <ClientForm action={createClientAction} packages={packages ?? []} today={todayIST()} />
    </>
  );
}
