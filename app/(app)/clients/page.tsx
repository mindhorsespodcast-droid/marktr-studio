import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, todayIST } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { btnPrimary, card, input, td, th } from "@/components/ui";
import { Pill } from "@/components/StatusBadge";

export const metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  await requireAdmin();
  const { q, show } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const showAll = show === "all";
  const today = todayIST();
  const supabase = await createClient();

  let req = supabase
    .from("clients")
    .select("id, business_name, contact_person, phone, city, is_active, is_sample, client_packages(end_date, packages(name, shoots_per_month)), shoots(shoot_date, status)")
    .order("business_name");
  if (!showAll) req = req.eq("is_active", true);
  if (query) req = req.or(`business_name.ilike.%${query.replace(/[%,()]/g, "")}%,contact_person.ilike.%${query.replace(/[%,()]/g, "")}%`);
  const { data: clients, error } = await req;

  return (
    <>
      <PageHeader kicker="Marktr Studio" title="Clients" actions={<Link href="/clients/new" className={btnPrimary}>Add client <span aria-hidden>↗</span></Link>} />

      <form className="mb-6 flex flex-col gap-3 sm:flex-row" role="search">
        <label htmlFor="q" className="sr-only">Search clients</label>
        <input id="q" name="q" defaultValue={query} placeholder="Search by business or contact name" className={`${input} sm:max-w-sm`} />
        <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
          <input type="checkbox" name="show" value="all" defaultChecked={showAll} className="size-4 accent-white" /> Show inactive
        </label>
        <button className="min-h-11 rounded-md border border-line-strong px-4 text-sm font-semibold">Search</button>
      </form>

      {error && <p className="text-overdue">Couldn&apos;t load clients. Please refresh.</p>}
      {clients && clients.length === 0 && (
        <div className={`${card} p-8 text-center text-muted`}>No clients found. <Link href="/clients/new" className="text-white underline">Add your first client</Link>.</div>
      )}

      {clients && clients.length > 0 && (
        <>
          {/* Phone: cards */}
          <ul className="space-y-3 md:hidden">
            {clients.map((c) => {
              const pkg = c.client_packages?.find((p) => !p.end_date)?.packages;
              const next = nextShoot(c.shoots, today);
              return (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className={`${card} block p-4`}>
                    <p className="font-bold">{c.business_name}</p>
                    <p className="text-sm text-muted">{[c.contact_person, c.phone].filter(Boolean).join(" · ")}</p>
                    <p className="mt-2 text-sm">{pkg ? pkg.name : "No package"}{next ? ` · Next shoot ${niceDate(next, { year: false })}` : ""}</p>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Desktop: table */}
          <div className={`${card} hidden overflow-x-auto md:block`}>
            <table className="w-full">
              <thead className="border-b border-line">
                <tr><th className={th}>Business</th><th className={th}>Contact</th><th className={th}>Package</th><th className={th}>Next shoot</th><th className={th}></th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {clients.map((c) => {
                  const pkg = c.client_packages?.find((p) => !p.end_date)?.packages;
                  const next = nextShoot(c.shoots, today);
                  return (
                    <tr key={c.id} className="hover:bg-card-2">
                      <td className={td}>
                        <Link href={`/clients/${c.id}`} className="font-semibold hover:underline">{c.business_name}</Link>
                        {c.city && <span className="block text-muted">{c.city}</span>}
                      </td>
                      <td className={td}>{c.contact_person}<span className="block text-muted">{c.phone}</span></td>
                      <td className={td}>{pkg ? <>{pkg.name}<span className="block text-muted">{pkg.shoots_per_month} shoots / month</span></> : <span className="text-muted">None</span>}</td>
                      <td className={td}>{next ? niceDate(next) : <span className="text-muted">Not booked</span>}</td>
                      <td className={`${td} text-right`}>{!c.is_active && <Pill>Inactive</Pill>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function nextShoot(shoots: { shoot_date: string; status: string }[] | null, today: string) {
  return (shoots ?? [])
    .filter((s) => s.shoot_date >= today && s.status === "pending")
    .map((s) => s.shoot_date)
    .sort()[0];
}
