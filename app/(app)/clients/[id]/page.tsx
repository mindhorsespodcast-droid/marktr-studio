import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, niceTime, rupees, todayIST } from "@/lib/format";
import { PAYMENT_LABEL, type ShootStatus } from "@/lib/status";
import { EDIT_KINDS, TASK_STATUS_LABEL, editCount, type EditRow } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { PaymentBadge } from "@/components/PaymentBadge";
import type { PaymentState } from "@/lib/money";
import { Pill, StatusBadge } from "@/components/StatusBadge";
import { btnPrimary, btnSecondary, card, eyebrow, h2, input, label, td, th } from "@/components/ui";
import { ChangePackageForm } from "./ChangePackageForm";
import { changePackageAction, endPackageAction } from "../actions";
import { ActionForm } from "@/components/ActionForm";
import { addClientHandlerAction } from "../../salaries/actions";

export const metadata = { title: "Client" };

export default async function ClientPage({ params }: PageProps<"/clients/[id]">) {
  const me = await requireAdmin();
  const { id } = await params;
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: c }, { data: history }, { data: shoots }, { data: packages }, { data: summary }, { data: bills }, { data: editRows }, { data: tasks }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("client_packages").select("id, start_date, end_date, monthly_price, notes, packages(name, price, shoots_per_month, deliverables)").eq("client_id", id).order("start_date", { ascending: false }),
    supabase.from("shoots").select("id, shoot_date, start_time, end_time, title, status, payment_status").eq("client_id", id).order("shoot_date", { ascending: false }),
    supabase.from("packages").select("id, name, shoots_per_month").eq("is_active", true).order("price"),
    supabase.rpc("client_month_summary", { p_month: `${today.slice(0, 7)}-01` }),
    supabase.from("invoice_summary").select("id, invoice_no, issue_date, total, balance, payment_state").eq("client_id", id).order("issue_date", { ascending: false }),
    supabase.rpc("client_edit_summary", { p_month: `${today.slice(0, 7)}-01` }),
    supabase.from("tasks").select("id, title, status, deadline, done_on, delivered_reels, delivered_videos, delivered_photos, delivered_posts").eq("client_id", id)
      .order("updated_at", { ascending: false }).limit(10),
  ]);
  const edits = ((editRows ?? []) as EditRow[]).filter((r) => r.client_id === id);
  const month = summary?.find((r) => r.client_id === id);
  if (!c) notFound();
  // Owner only: who handles this client and their monthly pay for it (RLS returns nothing for others)
  const isOwner = me.role === "owner";
  const [{ data: handlers }, { data: team }] = isOwner
    ? await Promise.all([
        supabase.from("client_handlers").select("id, staff_id, monthly_amount, start_date, end_date, profiles(full_name)").eq("client_id", id).order("start_date", { ascending: false }),
        supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
      ])
    : [{ data: null }, { data: null }];
  const handling = (handlers ?? []).filter((h) => !h.end_date || h.end_date >= today);
  const current = history?.find((h) => !h.end_date || h.end_date >= today);
  const pkg = current?.packages;


  const detail = (k: string, v: React.ReactNode) => (
    <div><dt className={eyebrow}>{k}</dt><dd className="mt-1 text-sm">{v || <span className="text-muted">—</span>}</dd></div>
  );

  return (
    <>
      <PageHeader
        kicker={c.is_sample ? "Client · Sample data" : "Client"}
        title={c.business_name}
        actions={<>
          <Link href={`/shoots/new?client=${c.id}`} className={btnPrimary}>Book shoot <span aria-hidden>↗</span></Link>
          <Link href={`/invoices/new?client=${c.id}`} className={btnSecondary}>Create bill</Link>
          <Link href={`/clients/${c.id}/edit`} className={btnSecondary}>Edit</Link>
        </>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
          <h2 className={`${h2} mb-5`}>Details</h2>
          <dl className="grid gap-5 sm:grid-cols-2">
            {detail("Contact person", c.contact_person)}
            {detail("Phone", c.phone && <a className="underline" href={`tel:${c.phone}`}>{c.phone}</a>)}
            {detail("WhatsApp", c.whatsapp && <a className="underline" href={`https://wa.me/91${c.whatsapp.replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noreferrer">{c.whatsapp}</a>)}
            {detail("Email", c.email && <a className="underline" href={`mailto:${c.email}`}>{c.email}</a>)}
            {detail("GST number", c.gst_number)}
            {detail("Address", [c.address, c.city, c.state].filter(Boolean).join(", "))}
            {detail("Missed shoots", c.missed_shoots === "expire" ? "Expire at month end" : "Carry forward to next month")}
            {detail("Status", c.is_active ? "Active" : "Inactive")}
          </dl>
          {c.notes && <div className="mt-5 border-t border-line pt-5"><p className={eyebrow}>Notes</p><p className="mt-2 whitespace-pre-line text-sm">{c.notes}</p></div>}
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className={`${h2} mb-5`}>Package</h2>
          {pkg ? (
            <>
              <p className="text-2xl font-extrabold">{pkg.name}</p>
              <p className="mt-1 text-sm text-muted">{rupees(current?.monthly_price ?? pkg.price)} / month · {pkg.shoots_per_month} shoots</p>
              {pkg.deliverables && <p className="mt-3 text-sm">{pkg.deliverables}</p>}
              {month && (
                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-4 text-center">
                  <div><p className="text-2xl font-extrabold">{month.package_shoots + month.carried_in}</p><p className="text-[10px] uppercase tracking-[0.14em] text-muted">This month{month.carried_in ? ` (+${month.carried_in} carried)` : ""}</p></div>
                  <div><p className="text-2xl font-extrabold">{month.done}</p><p className="text-[10px] uppercase tracking-[0.14em] text-muted">Done</p></div>
                  <div><p className={`text-2xl font-extrabold ${month.remaining ? "text-pending" : "text-shot"}`}>{month.remaining}</p><p className="text-[10px] uppercase tracking-[0.14em] text-muted">Remaining</p></div>
                </div>
              )}
              <p className="mt-2 text-xs text-muted">Since {niceDate(current!.start_date)}.</p>
              <form action={endPackageAction.bind(null, c.id, current!.id)} className="mt-3">
                <button className="min-h-11 text-sm text-muted underline-offset-4 hover:text-white hover:underline">End package today</button>
              </form>
            </>
          ) : <p className="text-sm text-muted">No active package.</p>}
          <ChangePackageForm action={changePackageAction.bind(null, c.id)} packages={packages ?? []} today={today} hasCurrent={Boolean(pkg)} />
        </section>
      </div>

      <section className={`${card} mt-6 p-5 sm:p-6`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className={h2}>Edits this month</h2>
          <Link href={`/tasks/new?client=${c.id}`} className={btnSecondary}>New task</Link>
        </div>
        {edits.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead className="border-b border-line"><tr><th className={th}>Type</th><th className={`${th} text-right`}>In package</th><th className={`${th} text-right`}>Carried</th><th className={`${th} text-right`}>Delivered</th><th className={`${th} text-right`}>Left</th></tr></thead>
              <tbody className="divide-y divide-line">
                {EDIT_KINDS.map((k) => edits.find((e) => e.kind === k.key)).filter(Boolean).map((e) => (
                  <tr key={e!.kind}>
                    <td className={`${td} font-semibold`}>{EDIT_KINDS.find((k) => k.key === e!.kind)!.label}</td>
                    <td className={`${td} text-right`}>{e!.included}</td>
                    <td className={`${td} text-right`}>{e!.carried_in || <span className="text-muted">—</span>}</td>
                    <td className={`${td} text-right`}>{e!.delivered}</td>
                    <td className={`${td} text-right text-lg font-extrabold ${e!.remaining ? "text-pending" : "text-shot"}`}>{e!.remaining}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted">No edits in this client&apos;s package. Add edit counts on the Packages page.</p>}
        <h3 className={`${eyebrow} mb-2 mt-6`}>Recent tasks</h3>
        <ul className="divide-y divide-line">
          {(tasks ?? []).map((t) => {
            const got = EDIT_KINDS.filter((k) => t[`delivered_${k.key}`] > 0).map((k) => editCount(t[`delivered_${k.key}`], k.key)).join(", ");
            return (
              <li key={t.id}>
                <Link href={`/tasks/${t.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 text-sm hover:underline">
                  <span className="font-semibold">{t.title}</span>
                  <span className="text-muted">{TASK_STATUS_LABEL[t.status]}{t.done_on ? ` · ${niceDate(t.done_on, { weekday: false })}` : t.deadline ? ` · due ${niceDate(t.deadline, { weekday: false })}` : ""}{got ? ` · ${got}` : ""}</span>
                </Link>
              </li>
            );
          })}
          {(!tasks || tasks.length === 0) && <li className="py-2 text-sm text-muted">No tasks yet.</li>}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className={`${h2} mb-4`}>Shoot history</h2>
        {shoots && shoots.length > 0 ? (
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full min-w-[560px]">
              <thead className="border-b border-line"><tr><th className={th}>Date</th><th className={th}>Shoot</th><th className={th}>Status</th><th className={th}>Payment</th></tr></thead>
              <tbody className="divide-y divide-line">
                {shoots.map((s) => (
                  <tr key={s.id} className="hover:bg-card-2">
                    <td className={td}><Link href={`/shoots/${s.id}`} className="font-semibold hover:underline">{niceDate(s.shoot_date)}</Link><span className="block text-muted">{niceTime(s.start_time)}–{niceTime(s.end_time)}</span></td>
                    <td className={td}>{s.title ?? "—"}</td>
                    <td className={td}><StatusBadge status={s.status as ShootStatus} date={s.shoot_date} today={today} /></td>
                    <td className={td}><Pill>{PAYMENT_LABEL[s.payment_status]}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={`${card} p-6 text-sm text-muted`}>No shoots yet.</p>}
      </section>

      <section className="mt-6">
        <h2 className={`${h2} mb-4`}>Bills</h2>
        <ul className={`${card} divide-y divide-line`}>
          {(bills ?? []).map((b) => (
            <li key={b.id}>
              <Link href={`/invoices/${b.id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm hover:bg-card-2">
                <span><span className="font-semibold">{b.invoice_no}</span> <span className="text-muted">· {niceDate(b.issue_date, { weekday: false })} · {rupees(b.total)}</span></span>
                <span className="flex items-center gap-3">{Number(b.balance) > 0 && b.payment_state !== "cancelled" && <span className="text-pending">{rupees(b.balance)} due</span>}<PaymentBadge state={b.payment_state as PaymentState} /></span>
              </Link>
            </li>
          ))}
          {(!bills || bills.length === 0) && <li className="p-4 text-sm text-muted">No bills yet.</li>}
        </ul>
      </section>

      {isOwner && (
        <section className={`${card} mt-6 p-5 sm:p-6`}>
          <h2 className={`${h2} mb-1`}>Who handles this client</h2>
          <p className="mb-4 text-sm text-muted">Owner only. Their monthly pay for this client goes on their salary slip.</p>
          <ul className="mb-5 divide-y divide-line">
            {handling.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <Link href={`/team/${h.staff_id}`} className="font-semibold underline-offset-4 hover:underline">{h.profiles?.full_name}</Link>
                <span className="text-muted"><b className="text-white">{rupees(h.monthly_amount)}/month</b> · since {niceDate(h.start_date, { weekday: false })}{h.end_date ? ` · until ${niceDate(h.end_date, { weekday: false })}` : ""}</span>
              </li>
            ))}
            {handling.length === 0 && <li className="py-2 text-sm text-muted">Nobody yet.</li>}
          </ul>
          <ActionForm action={addClientHandlerAction.bind(null, null, id)} reset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2">
              <label htmlFor="staff_id" className={label}>Person</label>
              <select id="staff_id" name="staff_id" required defaultValue="" className={input}>
                <option value="" disabled>Select person</option>
                {(team ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </select>
            </div>
            <div><label htmlFor="monthly_amount" className={label}>Monthly (₹)</label><input id="monthly_amount" name="monthly_amount" inputMode="decimal" required placeholder="0" className={input} /></div>
            <div><label htmlFor="start_date" className={label}>From</label><input id="start_date" name="start_date" type="date" required defaultValue={`${today.slice(0, 7)}-01`} className={input} /></div>
            <div className="sm:col-span-4"><button className={btnSecondary}>+ Add person</button><span className="ml-3 text-xs text-muted">To end or change an amount, open the person&apos;s pay page.</span></div>
          </ActionForm>
        </section>
      )}

      <section className="mt-6">
        <h2 className={`${h2} mb-4`}>Package history</h2>
        <ul className={`${card} divide-y divide-line`}>
          {(history ?? []).map((h) => (
            <li key={h.id} className="flex flex-wrap justify-between gap-2 p-4 text-sm">
              <span className="font-semibold">{h.packages?.name}</span>
              <span className="text-muted">{niceDate(h.start_date)} → {h.end_date ? niceDate(h.end_date) : "now"} · {rupees(h.monthly_price ?? h.packages?.price)}/month{h.notes ? ` · ${h.notes}` : ""}</span>
            </li>
          ))}
          {(!history || history.length === 0) && <li className="p-4 text-sm text-muted">No packages yet.</li>}
        </ul>
      </section>
    </>
  );
}
