import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate } from "@/lib/format";
import { n } from "@/lib/pay";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, btnSecondary, card, eyebrow, h2, input } from "@/components/ui";
import { approveAllAction, decideAction, type DecideKind } from "../salaries/actions";

export const metadata = { title: "Approvals" };

export default async function ApprovalsPage() {
  await requireOwner();
  const supabase = await createClient();
  const [{ data: people }, { data: leaves }, { data: shootPay }, { data: overtime }, { data: expenses }] = await Promise.all([
    supabase.from("profiles").select("id, full_name"),
    supabase.from("leaves").select("*").eq("status", "requested").order("from_date"),
    supabase.from("shoot_pay").select("id, staff_id, amount, shoots(shoot_date, title, clients(business_name))").eq("status", "waiting").order("created_at"),
    supabase.from("overtime").select("*, shoots(clients(business_name))").eq("status", "waiting").order("work_date"),
    supabase.from("shoot_expenses").select("id, added_by, description, amount, bill_photo_path, shoot_id, shoots(shoot_date, clients(business_name))").is("approved", null).order("created_at"),
  ]);
  const name = (id: string | null) => people?.find((p) => p.id === id)?.full_name ?? "Someone";

  // Shoots booked for people on the days they asked for leave
  const clashes = new Map<string, string[]>();
  for (const l of leaves ?? []) {
    const { data } = await supabase.from("shoot_staff").select("shoots!inner(shoot_date, status, clients(business_name))")
      .eq("staff_id", l.staff_id).gte("shoots.shoot_date", l.from_date).lte("shoots.shoot_date", l.to_date).neq("shoots.status", "cancelled");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const list = (data ?? []).map((r: any) => `${r.shoots.clients?.business_name} on ${niceDate(r.shoots.shoot_date, { year: false })}`);
    if (list.length) clashes.set(l.id, list);
  }

  const paths = (expenses ?? []).map((e) => e.bill_photo_path).filter(Boolean) as string[];
  const { data: signed } = paths.length ? await supabase.storage.from("bills").createSignedUrls(paths, 3600) : { data: [] };
  const photo = (p: string | null) => signed?.find((s) => s.path === p)?.signedUrl ?? undefined;

  const total = (leaves?.length ?? 0) + (shootPay?.length ?? 0) + (overtime?.length ?? 0) + (expenses?.length ?? 0);

  return (
    <>
      <PageHeader kicker="Owner only" title="Approvals" actions={<Link href="/salaries" className={btnSecondary}>Salaries</Link>} />

      {total === 0 ? (
        <p className={`${card} p-6 text-sm text-muted`}>All done. Nothing is waiting for you.</p>
      ) : (
        <ActionForm action={approveAllAction} className="mb-8 flex flex-wrap items-center gap-3"
          confirm={`Approve all ${total} waiting items at the amounts shown?`}>
          <button className={btnPrimary}>Approve all {total}</button>
          <p className="text-sm text-muted">Or approve one by one below. You can change an amount before approving.</p>
        </ActionForm>
      )}

      {!!leaves?.length && (
        <Section title="Leave requests" hint="Approved leave counts towards their paid leave allowance; any extra days are cut from fixed salary.">
          {leaves.map((l) => (
            <Item key={l.id} who={name(l.staff_id)}
              what={<>{niceDate(l.from_date)}{l.to_date !== l.from_date && <> to {niceDate(l.to_date)}</>}{l.half_day && " (half day)"}</>}
              detail={l.reason}
              warning={clashes.get(l.id) && `Booked for shoots: ${clashes.get(l.id)!.join(", ")}. Change the team on those shoots if you approve.`}>
              <Decide kind="leave" id={l.id} />
            </Item>
          ))}
        </Section>
      )}

      {!!shootPay?.length && (
        <Section title="Per-shoot pay" hint="Added automatically when a shoot is marked as Shot.">
          {shootPay.map((s) => (
            <Item key={s.id} who={name(s.staff_id)}
              what={<>{s.shoots?.clients?.business_name} · {s.shoots ? niceDate(s.shoots.shoot_date, { year: false }) : ""}</>}
              detail={s.shoots?.title}>
              <Decide kind="shoot_pay" id={s.id} amount={Number(s.amount)} />
            </Item>
          ))}
        </Section>
      )}

      {!!overtime?.length && (
        <Section title="Overtime" hint="Automatic when a shoot runs longer than the person's normal hours, or claimed by them.">
          {overtime.map((o) => (
            <Item key={o.id} who={name(o.staff_id)}
              what={<>{n(o.hours)} h on {niceDate(o.work_date, { year: false })}{o.shoots?.clients?.business_name ? ` · ${o.shoots.clients.business_name}` : ""}</>}
              detail={`${o.source === "auto" ? "Automatic: " : "Claimed: "}${o.reason}`}>
              <Decide kind="overtime" id={o.id} amount={Number(o.amount)} />
            </Item>
          ))}
        </Section>
      )}

      {!!expenses?.length && (
        <Section title="Shoot expenses" hint="Approved expenses are paid back on the person's next salary slip.">
          {expenses.map((e) => (
            <Item key={e.id} who={`Paid by ${name(e.added_by)}`}
              what={<>{e.description}</>}
              detail={<>
                <Link href={`/shoots/${e.shoot_id}`} className="underline">{e.shoots?.clients?.business_name}, {e.shoots ? niceDate(e.shoots.shoot_date, { year: false }) : ""}</Link>
                {photo(e.bill_photo_path) ? <> · <a href={photo(e.bill_photo_path)} target="_blank" rel="noreferrer" className="underline">Bill photo</a></> : " · No bill photo"}
              </>}>
              <Decide kind="expense" id={e.id} amount={Number(e.amount)} />
            </Item>
          ))}
        </Section>
      )}
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className={`${h2} mb-1`}>{title}</h2>
      <p className="mb-4 text-sm text-muted">{hint}</p>
      <ul className="space-y-3">{children}</ul>
    </section>
  );
}

function Item({ who, what, detail, warning, children }: {
  who: string; what: React.ReactNode; detail?: React.ReactNode; warning?: string | false; children: React.ReactNode;
}) {
  return (
    <li className={`${card} flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5`}>
      <div className="min-w-0">
        <p className={eyebrow}>{who}</p>
        <p className="mt-1 font-bold">{what}</p>
        {detail && <p className="mt-1 break-words text-sm text-muted">{detail}</p>}
        {warning && <p className="mt-2 text-sm text-pending">{warning}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}

function Decide({ kind, id, amount }: { kind: DecideKind; id: string; amount?: number }) {
  return (
    <ActionForm action={decideAction.bind(null, kind, id)} className="flex flex-wrap items-center gap-2 sm:justify-end">
      {amount !== undefined && (
        <>
          <label htmlFor={`a-${id}`} className="sr-only">Amount (₹)</label>
          <div className="relative w-28">
            <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
            <input id={`a-${id}`} name="amount" inputMode="numeric" defaultValue={amount} className={`${input} pl-7`} />
          </div>
        </>
      )}
      <button name="decision" value="approve" className={btnPrimary}>Approve</button>
      <button name="decision" value="reject" className={btnSecondary}>Reject</button>
    </ActionForm>
  );
}
