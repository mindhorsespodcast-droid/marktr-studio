import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/StatusBadge";
import { card, h2, td, th } from "@/components/ui";
import { EquipmentForm } from "./EquipmentForm";
import { addEquipmentAction, toggleEquipmentAction } from "./actions";

export const metadata = { title: "Equipment" };

export default async function EquipmentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: items } = await supabase.from("equipment").select("*").order("is_active", { ascending: false }).order("category").order("name");
  return (
    <>
      <PageHeader kicker="Gear" title="Equipment" />
      <div className={`${card} mb-8 overflow-x-auto`}>
        <table className="w-full min-w-[520px]">
          <thead className="border-b border-line"><tr><th className={th}>Name</th><th className={th}>Type</th><th className={th}>Serial</th><th className={th}></th></tr></thead>
          <tbody className="divide-y divide-line">
            {(items ?? []).map((e) => (
              <tr key={e.id} className={e.is_active ? "" : "opacity-60"}>
                <td className={`${td} font-semibold`}>{e.name}</td>
                <td className={td}>{e.category ?? "—"}</td>
                <td className={`${td} text-muted`}>{e.serial_no ?? "—"}</td>
                <td className={`${td} text-right`}>
                  <form action={toggleEquipmentAction.bind(null, e.id, !e.is_active)} className="inline-flex items-center gap-3">
                    {!e.is_active && <Pill>Retired</Pill>}
                    <button className="min-h-11 text-sm text-muted underline-offset-4 hover:text-white hover:underline">{e.is_active ? "Retire" : "Bring back"}</button>
                  </form>
                </td>
              </tr>
            ))}
            {(!items || items.length === 0) && <tr><td colSpan={4} className={`${td} text-muted`}>No equipment yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className={`${h2} mb-5`}>Add equipment</h2>
        <EquipmentForm action={addEquipmentAction} />
      </section>
    </>
  );
}
