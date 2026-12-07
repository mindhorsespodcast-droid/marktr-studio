import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL } from "@/lib/status";
import { PageHeader } from "@/components/PageHeader";
import { Pill } from "@/components/StatusBadge";
import { card, h2, input } from "@/components/ui";
import { AddPersonForm, ResetPasswordForm } from "./TeamForms";
import { addPersonAction, resetPasswordAction, setActiveAction, setRoleAction } from "./actions";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const me = await requireOwner();
  const supabase = await createClient();
  const { data: people } = await supabase.from("profiles").select("*").order("is_active", { ascending: false }).order("role").order("full_name");
  return (
    <>
      <PageHeader kicker="Owner only" title="Team" />
      <ul className="mb-8 grid gap-4 md:grid-cols-2">
        {(people ?? []).map((p) => (
          <li key={p.id} className={`${card} p-5 ${p.is_active ? "" : "opacity-60"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">{p.full_name}</p>
                <p className="break-all text-sm text-muted">{p.email}{p.phone ? ` · ${p.phone}` : ""}</p>
              </div>
              <div className="flex gap-2">{!p.is_active && <Pill>Switched off</Pill>}<Pill>{ROLE_LABEL[p.role as keyof typeof ROLE_LABEL]}</Pill></div>
            </div>
            <Link href={`/team/${p.id}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Pay details, leave &amp; salary</Link>
            {p.id === me.id ? (
              <p className="mt-3 text-sm text-muted">This is you.</p>
            ) : (
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-muted hover:text-white">Manage</summary>
                <form action={setRoleAction.bind(null, p.id)} className="mt-2 flex gap-2">
                  <label className="sr-only" htmlFor={`r-${p.id}`}>Role</label>
                  <select id={`r-${p.id}`} name="role" defaultValue={p.role} className={`${input} min-w-0 max-w-48`}>
                    <option value="staff">Staff</option><option value="manager">Manager</option><option value="owner">Owner</option>
                  </select>
                  <button className="min-h-11 rounded-md border border-line-strong px-3 text-sm font-semibold">Change role</button>
                </form>
                <ResetPasswordForm action={resetPasswordAction.bind(null, p.id)} />
                <form action={setActiveAction.bind(null, p.id, !p.is_active)} className="mt-3">
                  <button className={`min-h-11 text-sm font-semibold underline-offset-4 hover:underline ${p.is_active ? "text-overdue" : ""}`}>
                    {p.is_active ? "Switch off login (left the team)" : "Switch login back on"}
                  </button>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className={`${h2} mb-5`}>Add a person</h2>
        <AddPersonForm action={addPersonAction} />
      </section>
    </>
  );
}
