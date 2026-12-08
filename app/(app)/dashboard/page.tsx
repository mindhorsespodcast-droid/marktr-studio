import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, niceDate, rupees, todayIST } from "@/lib/format";
import { editsByClient, editsLeftList, editsLeftText, taskOverdue, type EditRow } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { btnPrimary, btnSecondary, card, eyebrow, h2, td, th } from "@/components/ui";

export const metadata = { title: "Dashboard" };

type Alert = { tone: "red" | "yellow" | "neutral"; text: React.ReactNode; href: string };

function monthBounds(m: string) {
  const [y, mo] = m.split("-").map(Number);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const shift = (n: number) => new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
  const label = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, mo - 1, 1)));
  return { from: `${m}-01`, to: `${m}-${String(days).padStart(2, "0")}`, days, prev: shift(-1), next: shift(1), label };
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const today = todayIST();
  const thisMonth = today.slice(0, 7);
  const m = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : thisMonth;
  const isCurrent = m === thisMonth;
  const mb = monthBounds(m);

  const supabase = await createClient();
  const [{ data: rows }, { data: monthShoots }, { data: overdueShoots }, { data: bills }, { data: editRows }, { data: openTasks }, { count: editPending }] = await Promise.all([
    supabase.rpc("client_month_summary", { p_month: mb.from }),
    supabase.from("shoots").select("id, status").gte("shoot_date", mb.from).lte("shoot_date", mb.to).neq("status", "cancelled"),
    supabase.from("shoots").select("id, shoot_date, title, clients(business_name)").eq("status", "pending").lt("shoot_date", today).order("shoot_date"),
    supabase.from("invoice_summary").select("id, invoice_no, client_name, balance, due_date, payment_state").in("payment_state", ["unpaid", "part_paid", "overdue"]),
    supabase.rpc("client_edit_summary", { p_month: mb.from }),
    supabase.from("tasks").select("id, title, status, deadline, clients(business_name)").neq("status", "done").not("deadline", "is", null).lte("deadline", addDays(today, 1)).order("deadline"),
    supabase.from("shoots").select("id", { count: "exact", head: true }).in("status", ["shot", "editing"]),
  ]);
  const edits = editsByClient(editRows as EditRow[] | null);
  const lateTasks = (openTasks ?? []).filter((t) => taskOverdue(t, today));
  const dueTasks = (openTasks ?? []).filter((t) => !taskOverdue(t, today));
  const clients = rows ?? [];

  const total = monthShoots?.length ?? 0;
  const completed = (monthShoots ?? []).filter((s) => s.status !== "pending").length;
  const remaining = clients.reduce((a, c) => a + c.remaining, 0);
  const pendingMoney = (bills ?? []).reduce((a, b) => a + Number(b.balance), 0);
  const overdueBills = (bills ?? []).filter((b) => b.payment_state === "overdue");

  // ---------- Alerts ----------
  const alerts: Alert[] = [];
  for (const s of overdueShoots ?? []) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    alerts.push({ tone: "red", href: `/shoots/${s.id}`, text: <><b>{(s.clients as any)?.business_name}</b>: shoot on {niceDate(s.shoot_date, { year: false })} is overdue (still Pending).</> });
  }
  for (const b of overdueBills) {
    alerts.push({ tone: "red", href: `/invoices/${b.id}`, text: <><b>{b.client_name}</b>: bill {b.invoice_no} overdue since {niceDate(b.due_date, { year: false })}, {rupees(b.balance)} due.</> });
  }
  for (const t of lateTasks) {
    alerts.push({ tone: "red", href: `/tasks/${t.id}`, text: <>Task <b>{t.title}</b>{t.clients?.business_name ? ` (${t.clients.business_name})` : ""} was due {niceDate(t.deadline!, { year: false })}.</> });
  }
  if (isCurrent) {
    const daysLeft = mb.days - Number(today.slice(8));
    for (const c of clients) {
      const notBooked = c.remaining - c.booked_pending;
      if (daysLeft <= 7 && c.remaining > 0) {
        alerts.push({ tone: "yellow", href: `/clients/${c.client_id}`, text: <>Month ends in {daysLeft} day{daysLeft === 1 ? "" : "s"}: <b>{c.client_name}</b> has {c.remaining} shoot{c.remaining === 1 ? "" : "s"} left ({c.booked_pending} booked){c.missed_shoots === "expire" ? " and unused shoots will expire" : ""}.</> });
      } else if (notBooked > 0) {
        alerts.push({ tone: "yellow", href: `/shoots/new?client=${c.client_id}`, text: <><b>{c.client_name}</b>: {notBooked} remaining shoot{notBooked === 1 ? " is" : "s are"} not booked yet.</> });
      }
    }
    if (daysLeft <= 7) {
      for (const [clientId, er] of edits) {
        const left = editsLeftText(er);
        const name = clients.find((c) => c.client_id === clientId)?.client_name;
        if (left && name) alerts.push({ tone: "yellow", href: `/clients/${clientId}`, text: <>Month ends in {daysLeft} day{daysLeft === 1 ? "" : "s"}: <b>{name}</b> still has edits to deliver ({left}).</> });
      }
    }
  }
  for (const c of clients) {
    if (c.package_shoots > 0 && c.remaining === 0) {
      alerts.push({ tone: "neutral", href: `/clients/${c.client_id}`, text: <><b>{c.client_name}</b> has used all package shoots for {mb.label.split(" ")[0]}.</> });
    }
    if (c.package_ends && c.package_ends >= today && c.package_ends <= addDays(today, 14)) {
      alerts.push({ tone: "neutral", href: `/clients/${c.client_id}`, text: <><b>{c.client_name}</b>&apos;s package ends on {niceDate(c.package_ends, { year: false })}. Renew?</> });
    }
  }

  const stat = (label: string, value: React.ReactNode, tone?: string, href?: string) => {
    const inner = (
      <>
        <p className={eyebrow}>{label}</p>
        <p className={`mt-3 text-4xl font-extrabold tracking-tight ${tone ?? ""}`}>{value}</p>
      </>
    );
    return href
      ? <Link href={href} className={`${card} block p-5 transition hover:border-line-strong`}>{inner}</Link>
      : <div className={`${card} p-5`}>{inner}</div>;
  };
  const dot = { red: "bg-overdue", yellow: "bg-pending", neutral: "bg-white" };

  return (
    <>
      <PageHeader kicker={`Hi ${me.full_name.replace(/^SAMPLE\s+/, "").split(" ")[0]} · Dashboard`} title={mb.label}
        actions={<>
          <Link href={`/dashboard?m=${mb.prev}`} className={btnSecondary} aria-label="Previous month">←</Link>
          {!isCurrent && <Link href="/dashboard" className={btnSecondary}>This month</Link>}
          <Link href={`/dashboard?m=${mb.next}`} className={btnSecondary} aria-label="Next month">→</Link>
        </>} />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {stat("Shoots this month", total, undefined, `/calendar?m=${m}`)}
        {stat("Completed", completed, completed ? "text-shot" : "")}
        {stat("Shoots pending", remaining, remaining ? "text-pending" : "")}
        {stat("Edits pending", editPending ?? 0, editPending ? "text-pending" : "", "/shoots?view=edit")}
        {stat("Overdue", overdueShoots?.length ?? 0, overdueShoots?.length ? "text-overdue" : "", "/shoots?view=overdue")}
        {stat("Tasks due / late", <>{dueTasks.length}<span className="text-muted"> / </span><span className={lateTasks.length ? "text-overdue" : ""}>{lateTasks.length}</span></>, undefined, "/tasks")}
        <div className="col-span-2">{stat("Payments pending", rupees(pendingMoney), overdueBills.length ? "text-overdue" : pendingMoney ? "text-pending" : "", "/invoices?show=due")}</div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <h2 className={`${h2} mb-4`}>Clients this month</h2>
          {/* Phone: cards */}
          <ul className="space-y-3 md:hidden">
            {clients.map((c) => (
              <li key={c.client_id}>
                <Link href={`/clients/${c.client_id}`} className={`${card} block p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold">{c.client_name}</p>
                    <p className={`text-2xl font-extrabold ${c.remaining ? "text-pending" : "text-shot"}`}>{c.remaining}<span className="ml-1 text-xs font-semibold text-muted">left</span></p>
                  </div>
                  <p className="text-sm text-muted">{c.package_name ?? "No package"} · {c.done} of {c.package_shoots + c.carried_in} done{c.carried_in ? ` (incl. ${c.carried_in} carried)` : ""}</p>
                  <p className="mt-1 text-sm text-muted">Edits left: {editsLeftText(edits.get(c.client_id)) || "none"}</p>
                  <p className="mt-2 text-sm">Next: {c.next_shoot ? niceDate(c.next_shoot, { year: false }) : <span className="text-muted">not booked</span>}{Number(c.payment_due) > 0 && <> · <span className="text-pending">{rupees(c.payment_due)} due</span></>}</p>
                </Link>
              </li>
            ))}
          </ul>
          {/* Desktop: table */}
          <div className={`${card} hidden overflow-x-auto md:block`}>
            <table className="w-full">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>Client</th><th className={`${th} text-right`}>In package</th><th className={`${th} text-right`}>Done</th>
                  <th className={`${th} text-right`}>Remaining</th><th className={th}>Edits left</th><th className={th}>Next shoot</th><th className={`${th} text-right`}>Payment due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {clients.map((c) => (
                  <tr key={c.client_id} className="hover:bg-card-2">
                    <td className={td}><Link href={`/clients/${c.client_id}`} className="font-semibold hover:underline">{c.client_name}</Link><span className="block text-muted">{c.package_name ?? "No package"}</span></td>
                    <td className={`${td} text-right`}>{c.package_shoots}{c.carried_in ? <span className="block text-xs text-muted">+{c.carried_in} carried</span> : null}</td>
                    <td className={`${td} text-right`}>{c.done}</td>
                    <td className={`${td} text-right text-lg font-extrabold ${c.remaining ? "text-pending" : "text-shot"}`}>{c.remaining}</td>
                    <td className={`${td} text-sm`}>{editsLeftList(edits.get(c.client_id)).map((x) => <span key={x} className="block whitespace-nowrap">{x}</span>)}{editsLeftList(edits.get(c.client_id)).length === 0 && <span className="text-muted">—</span>}</td>
                    <td className={td}>{c.next_shoot ? niceDate(c.next_shoot, { year: false }) : <span className="text-muted">Not booked</span>}{c.overdue ? <span className="block text-xs text-overdue">{c.overdue} overdue</span> : null}</td>
                    <td className={`${td} text-right`}>{Number(c.payment_due) > 0 ? rupees(c.payment_due) : <span className="text-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {clients.length === 0 && <p className={`${card} p-6 text-sm text-muted`}>No clients with a package this month. <Link href="/clients/new" className="text-white underline">Add a client</Link>.</p>}
          <p className="mt-3 text-xs text-muted">Remaining = package shoots + carried forward − shoots marked Shot. Missed shoots carry forward or expire per client setting. Edits left work the same way, counted from tasks approved as Done.</p>
        </section>

        <section>
          <h2 className={`${h2} mb-4`}>Alerts</h2>
          <ul className={`${card} divide-y divide-line`}>
            {alerts.map((a, i) => (
              <li key={i}>
                <Link href={a.href} className="flex min-h-11 gap-3 p-4 text-sm hover:bg-card-2">
                  <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${dot[a.tone]}`} />
                  <span>{a.text}</span>
                </Link>
              </li>
            ))}
            {alerts.length === 0 && <li className="p-4 text-sm text-muted">All clear. Nothing needs attention.</li>}
          </ul>
          <Link href="/invoices/new" className={`${btnPrimary} mt-4 w-full`}>Create bill <span aria-hidden>↗</span></Link>
        </section>
      </div>
    </>
  );
}
