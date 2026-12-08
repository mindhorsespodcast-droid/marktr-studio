import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, niceStamp, niceTime, rupees, todayIST } from "@/lib/format";
import { NEXT_STATUS, PAYMENT_LABEL, STATUS_LABEL, SHOOT_STATUSES, type ShootStatus } from "@/lib/status";
import { TASK_STATUS_LABEL } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { Pill, StatusBadge } from "@/components/StatusBadge";
import { FormError, Notice } from "@/components/FormMessage";
import { btnDanger, btnPrimary, btnSecondary, card, eyebrow, h2, input } from "@/components/ui";
import { setPaymentStatusAction, setStatusAction, setStatusFromFormAction } from "../actions";

export const metadata = { title: "Shoot" };

type Shoot = {
  id: string; shoot_date: string; start_time: string; end_time: string; location: string | null; title: string | null;
  brief: string | null; onsite_contact: string | null; status: ShootStatus; client_name: string; team: string | null;
  equipment: string | null; payment_status?: string; client_id?: string; is_sample?: boolean;
};

export default async function ShootPage({ params, searchParams }: PageProps<"/shoots/[id]">) {
  const me = await getMe();
  const isAdmin = me.role !== "staff";
  const { id } = await params;
  const { error: errorMsg, done } = await searchParams;
  const today = todayIST();
  const supabase = await createClient();

  let shoot: Shoot | null = null;
  let assigned = false;
  if (isAdmin) {
    const { data } = await supabase
      .from("shoots")
      .select("*, clients(business_name), shoot_staff(staff_id, profiles(full_name)), shoot_equipment(equipment(name))")
      .eq("id", id).maybeSingle();
    if (data) {
      shoot = {
        ...data,
        client_name: data.clients?.business_name,
        team: data.shoot_staff.map((x: { profiles: { full_name: string } }) => x.profiles?.full_name).join(", "),
        equipment: data.shoot_equipment.map((x: { equipment: { name: string } }) => x.equipment?.name).join(", "),
      };
      assigned = data.shoot_staff.some((x: { staff_id: string }) => x.staff_id === me.id);
    }
  } else {
    const { data } = await supabase.from("my_shoots").select("*").eq("id", id).maybeSingle();
    shoot = data;
    assigned = Boolean(data);
  }
  if (!shoot) notFound();

  const [{ data: reports }, { data: expenses }, { data: log }, { data: tasks }] = await Promise.all([
    supabase.from("shoot_reports").select("*, profiles(full_name)").eq("shoot_id", id).order("marked_at", { ascending: false }),
    supabase.from("shoot_expenses").select("*").eq("shoot_id", id).order("created_at"),
    isAdmin ? supabase.from("shoot_status_log").select("*, profiles(full_name)").eq("shoot_id", id).order("id", { ascending: false }) : Promise.resolve({ data: [] }),
    isAdmin ? supabase.from("tasks").select("id, title, status, deadline, editor:profiles!tasks_editor_id_fkey(full_name)").eq("shoot_id", id).order("created_at") : Promise.resolve({ data: [] }),
  ]);
  const current = reports?.find((r) => !r.superseded_at);
  const old = reports?.filter((r) => r.superseded_at) ?? [];

  // Private bill photos: short-lived links
  const paths = (expenses ?? []).map((e) => e.bill_photo_path).filter(Boolean) as string[];
  const signed = paths.length ? (await supabase.storage.from("bills").createSignedUrls(paths, 600)).data ?? [] : [];
  const photoUrl = (p: string | null) => signed.find((s) => s.path === p)?.signedUrl ?? undefined;

  const canMark = shoot.status === "pending" && (assigned || isAdmin);
  const next = NEXT_STATUS[shoot.status];
  const detail = (k: string, v: React.ReactNode) => (
    <div><dt className={eyebrow}>{k}</dt><dd className="mt-1 text-sm whitespace-pre-line">{v || <span className="text-muted">—</span>}</dd></div>
  );

  return (
    <>
      <PageHeader
        kicker={`${niceDate(shoot.shoot_date)} · ${niceTime(shoot.start_time)}–${niceTime(shoot.end_time)}`}
        title={shoot.client_name}
        actions={isAdmin ? <Link href={`/shoots/${id}/edit`} className={btnSecondary}>Edit shoot</Link> : undefined}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <StatusBadge status={shoot.status} date={shoot.shoot_date} today={today} />
        {isAdmin && shoot.payment_status && <Pill>Payment: {PAYMENT_LABEL[shoot.payment_status]}</Pill>}
        {shoot.is_sample && <Pill>Sample data</Pill>}
      </div>

      <FormError message={typeof errorMsg === "string" ? errorMsg : undefined} />
      {done && shoot.status === "shot" && (
        <div className="mb-6"><Notice>Saved. The shoot is marked as Shot, the owner has been notified and an editing task was created.</Notice></div>
      )}

      {canMark && (
        <Link href={`/shoots/${id}/mark-shot`} className={`${btnPrimary} mb-6 w-full sm:w-auto`}>
          Mark as Shot <span aria-hidden>↗</span>
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${card} p-5 sm:p-6 lg:col-span-2`}>
          <h2 className={`${h2} mb-5`}>{shoot.title ?? "Shoot details"}</h2>
          <dl className="grid gap-5 sm:grid-cols-2">
            {detail("Location", shoot.location && (
              <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shoot.location)}`}>{shoot.location}</a>
            ))}
            {detail("On-site contact", shoot.onsite_contact)}
            {detail("Team", shoot.team)}
            {detail("Equipment", shoot.equipment)}
            <div className="sm:col-span-2">{detail("Brief", shoot.brief)}</div>
          </dl>
        </section>

        {isAdmin && (
          <section className={`${card} space-y-5 p-5 sm:p-6`}>
            <h2 className={h2}>Status</h2>
            {next && (
              <form action={setStatusAction.bind(null, id, next)}>
                <button className={`${btnPrimary} w-full`}>Move to {STATUS_LABEL[next]}</button>
              </form>
            )}
            {shoot.status !== "pending" && (
              <form action={setStatusFromFormAction.bind(null, id)} className="flex gap-2">
                <label htmlFor="status" className="sr-only">Set status</label>
                <select id="status" name="status" defaultValue={shoot.status} className={input}>
                  {SHOOT_STATUSES.filter((s) => s !== "pending" || me.role === "owner").map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
                <button className={btnSecondary}>Set</button>
              </form>
            )}
            {shoot.status !== "cancelled" && shoot.status !== "delivered" && (
              <form action={setStatusAction.bind(null, id, "cancelled")}>
                <button className={`${btnDanger} w-full`}>Cancel shoot</button>
              </form>
            )}
            {me.role === "owner" && shoot.status !== "pending" && (
              <form action={setStatusAction.bind(null, id, "pending")}>
                <button className={`${btnSecondary} w-full`}>Move back to Pending</button>
                <p className="mt-2 text-xs text-muted">Owner only. The current report is kept in history.</p>
              </form>
            )}
            <form action={setPaymentStatusAction.bind(null, id)} className="border-t border-line pt-5">
              <label htmlFor="payment_status" className={`${eyebrow} mb-2 block`}>Payment status</label>
              <div className="flex gap-2">
                <select id="payment_status" name="payment_status" defaultValue={shoot.payment_status} className={input}>
                  {Object.entries(PAYMENT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <button className={btnSecondary}>Save</button>
              </div>
            </form>
          </section>
        )}
      </div>

      {current && (
        <section className={`${card} mt-6 p-5 sm:p-6`}>
          <h2 className={`${h2} mb-1`}>Shoot report</h2>
          <p className="mb-5 text-sm text-muted">Marked as Shot by <span className="text-white">{current.profiles?.full_name}</span> on {niceStamp(current.marked_at)}</p>
          <dl className="grid gap-5 sm:grid-cols-2">
            {detail("Footage", <a href={current.footage_link} target="_blank" rel="noreferrer" className="break-all underline">{current.footage_link}</a>)}
            {detail("Actual time", `${niceTime(current.actual_start)}–${niceTime(current.actual_end)}`)}
            {detail("What was shot", current.what_was_shot)}
            {detail("Issues", current.issues)}
            {detail("Cash collected", Number(current.cash_collected) > 0 ? rupees(current.cash_collected) : "None")}
            {detail("Content ideas", current.content_ideas)}
          </dl>
          {expenses && expenses.length > 0 && (
            <div className="mt-6 border-t border-line pt-5">
              <p className={`${eyebrow} mb-3`}>Expenses</p>
              <ul className="space-y-2">
                {expenses.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{e.description}</span>
                    <span className="flex items-center gap-3">
                      <span className="font-semibold">{rupees(e.amount)}</span>
                      {photoUrl(e.bill_photo_path ?? null) && <a href={photoUrl(e.bill_photo_path ?? null)} target="_blank" rel="noreferrer" className="underline">Bill photo</a>}
                      <Pill>{e.approved === null ? "Awaiting approval" : e.approved ? "Approved" : "Rejected"}</Pill>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {isAdmin && (
        <section className={`${card} mt-6 p-5 sm:p-6`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className={h2}>Editing tasks</h2>
            <Link href={`/tasks/new?shoot=${id}${shoot.client_id ? `&client=${shoot.client_id}` : ""}`} className={btnSecondary}>New task</Link>
          </div>
          <ul className="divide-y divide-line text-sm">
            {(tasks ?? []).map((t) => (
              <li key={t.id}>
                <Link href={`/tasks/${t.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 hover:underline">
                  <span className="font-semibold">{t.title}</span>
                  <span className="text-muted">
                    {t.editor?.full_name ?? "Not assigned"} · due {t.deadline ? niceDate(t.deadline, { year: false }) : "—"} · {TASK_STATUS_LABEL[t.status]}
                  </span>
                </Link>
              </li>
            ))}
            {(!tasks || tasks.length === 0) && <li className="py-2 text-muted">No tasks yet. One is created automatically when the shoot is marked as Shot.</li>}
          </ul>
        </section>
      )}

      {isAdmin && log && log.length > 0 && (
        <section className={`${card} mt-6 p-5 sm:p-6`}>
          <h2 className={`${h2} mb-4`}>History</h2>
          <ol className="space-y-2 text-sm">
            {log.map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2">
                <span>{l.from_status ? `${STATUS_LABEL[l.from_status as ShootStatus]} → ` : "Booked as "}<span className="font-semibold">{STATUS_LABEL[l.to_status as ShootStatus]}</span></span>
                <span className="text-muted">{l.profiles?.full_name ?? "System"} · {niceStamp(l.changed_at)}</span>
              </li>
            ))}
          </ol>
          {old.length > 0 && <p className="mt-4 text-xs text-muted">{old.length} earlier report{old.length > 1 ? "s" : ""} kept from before the shoot was moved back to Pending.</p>}
        </section>
      )}
    </>
  );
}
