import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { card } from "@/components/ui";
import { PackageForm } from "../../PackageForm";
import { savePackageAction } from "../../actions";

export const metadata = { title: "Edit package" };

export default async function EditPackagePage({ params }: PageProps<"/packages/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: pkg } = await supabase.from("packages").select("*").eq("id", id).maybeSingle();
  if (!pkg) notFound();
  return (
    <>
      <PageHeader kicker="Edit package" title={pkg.name} />
      <div className={`${card} p-5 sm:p-6`}>
        <PackageForm action={savePackageAction.bind(null, id)} pkg={pkg} />
        <p className="mt-4 text-sm text-muted">Changing the price here doesn&apos;t change clients who have a custom price.</p>
      </div>
    </>
  );
}
