import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ShootForm } from "../../ShootForm";
import { saveShootAction } from "../../actions";
import { shootFormOptions } from "../../options";

export const metadata = { title: "Edit shoot" };

export default async function EditShootPage({ params }: PageProps<"/shoots/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: s } = await supabase.from("shoots").select("*, shoot_staff(staff_id), shoot_equipment(equipment_id)").eq("id", id).maybeSingle();
  if (!s) notFound();
  const opts = await shootFormOptions();
  return (
    <>
      <PageHeader kicker="Edit shoot" title={s.title ?? "Shoot"} />
      <ShootForm
        action={saveShootAction.bind(null, id)}
        {...opts}
        values={{
          ...s,
          staff: s.shoot_staff.map((x: { staff_id: string }) => x.staff_id),
          equipment: s.shoot_equipment.map((x: { equipment_id: string }) => x.equipment_id),
        }}
      />
    </>
  );
}
