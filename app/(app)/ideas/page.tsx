import Link from "next/link";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate } from "@/lib/format";
import { IDEA_FORMAT_LABEL, IDEA_STATUS_LABEL } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, eyebrow, h2, input, label } from "@/components/ui";
import { addIdeaAction, deleteIdeaAction, setIdeaStatusAction } from "./actions";

export const metadata = { title: "Ideas" };

const VIEWS = [
  { key: "open", label: "Open", statuses: ["new", "approved", "planned"] },
  { key: "used", label: "Used", statuses: ["used"] },
  { key: "dropped", label: "Dropped", statuses: ["dropped"] },
];

export default async function IdeasPage({ searchParams }: PageProps<"/ideas">) {
  const me = await getMe();
  const isAdmin = me.role !== "staff";
  const sp = await searchParams;
  const view = VIEWS.find((v) => v.key === sp.view) ?? VIEWS[0];
  const client = typeof sp.client === "string" ? sp.client : "";
  const supabase = await createClient();

  let q = supabase.from("ideas_view").select("*").in("status", view.statuses).order("created_at", { ascending: false });
  if (client === "none") q = q.is("client_id", null);
  else if (client) q = q.eq("client_id", client);
  // Clients to tag: admins all; staff only clients they shoot for.
  const clientsQ = isAdmin
    ? supabase.from("clients").select("id, business_name").eq("is_active", true).order("business_name")
    : supabase.from("my_shoots").select("client_id, client_name");
  const [{ data: ideas }, { data: rawClients }] = await Promise.all([q, clientsQ]);
  const clients = isAdmin
    ? ((rawClients ?? []) as { id: string; business_name: string }[]).map((c) => ({ id: c.id, name: c.business_name }))
    : [...new Map(((rawClients ?? []) as { client_id: string | null; client_name: string | null }[])
        .filter((c) => c.client_id).map((c) => [c.client_id!, { id: c.client_id!, name: c.client_name ?? "" }])).values()];
  const order = ["approved", "new", "planned"];
  const list = [...(ideas ?? [])].sort((a, b) => order.indexOf(a.status!) - order.indexOf(b.status!));

  return (
    <>
      <PageHeader kicker="Everyone can add" title="Ideas" />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <nav aria-label="Idea status" className="mb-4 flex flex-wrap gap-2">
            {VIEWS.map((v) => (
              <Link key={v.key} href={`/ideas?view=${v.key}${client ? `&client=${client}` : ""}`} aria-current={v.key === view.key ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-md border px-4 text-sm font-semibold ${v.key === view.key ? "border-white bg-white text-black" : "border-line-strong text-muted hover:text-white"}`}>
                {v.label}
              </Link>
            ))}
            <form className="flex items-center gap-2">
              <input type="hidden" name="view" value={view.key} />
              <label htmlFor="client" className="sr-only">Client</label>
              <select id="client" name="client" defaultValue={client} className={`${input} w-44`}>
                <option value="">All clients</option>
                <option value="none">Marktr / no client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button className={btnSecondary}>Show</button>
            </form>
          </nav>

          <ul className="space-y-3">
            {list.map((i) => (
              <li key={i.id} className={`${card} p-4 sm:p-5`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={eyebrow}>{IDEA_FORMAT_LABEL[i.format!]} · {i.client_name ?? "Marktr / no client"}</p>
                    <p className="mt-1 font-bold">{i.title}</p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${i.status === "approved" ? "border-white text-white" : "border-line-strong text-muted"}`}>
                    {IDEA_STATUS_LABEL[i.status!]}
                  </span>
                </div>
                {i.details && i.details !== i.title && <p className="mt-2 whitespace-pre-line break-words text-sm text-muted">{i.details}</p>}
                {i.reference_link && <a href={i.reference_link} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all text-sm underline">Reference</a>}
                <p className="mt-3 text-xs text-muted">
                  {i.added_by_name ?? "Someone"} · {niceDate(i.created_at!.slice(0, 10), { weekday: false })}
                  {i.shoot_id ? " · from a shoot report" : ""}
                  {i.task_id && <> · <Link href={`/tasks/${i.task_id}`} className="underline">see task</Link></>}
                </p>
                {(isAdmin || (i.added_by === me.id && i.status === "new")) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {isAdmin && (
                      <ActionForm action={setIdeaStatusAction.bind(null, i.id!)} className="flex flex-wrap items-center gap-2">
                        <label htmlFor={`st-${i.id}`} className="sr-only">Status</label>
                        <select id={`st-${i.id}`} name="status" defaultValue={i.status!} className={`${input} w-36`}>
                          {Object.entries(IDEA_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                        <button className="min-h-11 rounded-md border border-line-strong px-3 text-sm font-semibold">Update</button>
                      </ActionForm>
                    )}
                    {isAdmin && !i.task_id && <Link href={`/tasks/new?idea=${i.id}`} className="inline-flex min-h-11 items-center rounded-md border border-line-strong px-3 text-sm font-semibold">Turn into task</Link>}
                    {isAdmin && i.client_id && <Link href={`/shoots/new?client=${i.client_id}`} className="inline-flex min-h-11 items-center rounded-md border border-line-strong px-3 text-sm font-semibold">Book a shoot</Link>}
                    <ActionForm action={deleteIdeaAction.bind(null, i.id!)} confirm="Remove this idea?">
                      <button className="min-h-11 px-2 text-sm text-muted underline">Remove</button>
                    </ActionForm>
                  </div>
                )}
              </li>
            ))}
            {list.length === 0 && <li className={`${card} p-6 text-sm text-muted`}>No ideas here yet.</li>}
          </ul>
        </div>

        <section className={`${card} order-first h-fit p-5 sm:p-6 lg:order-none`}>
          <h2 className={`${h2} mb-1`}>Add an idea</h2>
          <p className="mb-5 text-sm text-muted">Reels, posts, campaigns, anything. Ideas from shoot reports are added automatically.</p>
          <ActionForm action={addIdeaAction} reset className="space-y-4">
            <div><label htmlFor="title" className={label}>Idea *</label><input id="title" name="title" required maxLength={120} className={input} /></div>
            <div><label htmlFor="details" className={label}>Details</label><textarea id="details" name="details" rows={3} placeholder="Hook, shots, music, caption..." className={input} /></div>
            <div>
              <label htmlFor="new_client" className={label}>For client</label>
              <select id="new_client" name="client_id" defaultValue="" className={input}>
                <option value="">Marktr / no client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="format" className={label}>Format</label>
              <select id="format" name="format" defaultValue="reel" className={input}>
                {Object.entries(IDEA_FORMAT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div><label htmlFor="reference_link" className={label}>Reference link</label><input id="reference_link" name="reference_link" placeholder="https://instagram.com/..." className={input} /></div>
            <button className={btnPrimary}>Add idea</button>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
