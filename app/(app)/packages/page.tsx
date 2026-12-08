import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { rupees } from "@/lib/format";
import { EDIT_KINDS, editCount } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/StatusBadge";
import { card, eyebrow, h2 } from "@/components/ui";
import { PackageForm } from "./PackageForm";
import { savePackageAction } from "./actions";

export const metadata = { title: "Packages" };

function editsLine(p: { reels_per_month: number; videos_per_month: number; photos_per_month: number; posts_per_month: number }) {
  return EDIT_KINDS.filter((k) => p[`${k.key}_per_month`] > 0).map((k) => editCount(p[`${k.key}_per_month`], k.key)).join(" · ") + " / month";
}

export default async function PackagesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: packages } = await supabase.from("packages").select("*, client_packages(id, end_date)").order("is_active", { ascending: false }).order("price");

  return (
    <>
      <PageHeader kicker="Services" title="Packages" />
      <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(packages ?? []).map((p) => {
          const clients = (p.client_packages ?? []).filter((cp: { end_date: string | null }) => !cp.end_date).length;
          return (
            <Link key={p.id} href={`/packages/${p.id}/edit`} className={`${card} block p-6 transition hover:border-line-strong ${p.is_active ? "" : "opacity-60"}`}>
              <div className="mb-4 flex items-start justify-between gap-2">
                <p className={eyebrow}>{p.shoots_per_month} shoots / month</p>
                {!p.is_active && <Pill>Inactive</Pill>}
              </div>
              <p className="text-2xl font-extrabold uppercase tracking-tight">{p.name}</p>
              <p className="mt-1 text-3xl font-extrabold">{rupees(p.price)}<span className="text-sm font-medium text-muted"> / month</span></p>
              {p.deliverables && <p className="mt-4 text-sm text-muted">{p.deliverables}</p>}
              <p className="mt-3 text-sm">{EDIT_KINDS.some((k) => p[`${k.key}_per_month`] > 0) ? editsLine(p) : <span className="text-muted">No edit counts set</span>}</p>
              <p className="mt-4 border-t border-line pt-4 text-sm">{p.revisions} revisions · {clients} active client{clients === 1 ? "" : "s"}</p>
            </Link>
          );
        })}
      </div>
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className={`${h2} mb-5`}>Add a package</h2>
        <PackageForm action={savePackageAction.bind(null, null)} />
      </section>
    </>
  );
}
