import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { ClientForm } from "../../ClientForm";
import { updateClientAction } from "../../actions";

export const metadata = { title: "Edit client" };

export default async function EditClientPage({ params }: PageProps<"/clients/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();
  return (
    <>
      <PageHeader kicker="Edit client" title={client.business_name} />
      <ClientForm action={updateClientAction.bind(null, id)} client={client} today={todayIST()} />
    </>
  );
}
