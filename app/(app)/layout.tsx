import Link from "next/link";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL } from "@/lib/status";
import { Logo } from "@/components/Logo";
import { NavLinks, type NavItem } from "@/components/NavLinks";
import { logout } from "@/app/login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await getMe();
  const supabase = await createClient();
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false);

  // Owner: how many things wait for approval (shoot pay, overtime, expenses, leave)
  let waiting = 0;
  if (me.role === "owner") {
    const counts = await Promise.all([
      supabase.from("shoot_pay").select("id", { count: "exact", head: true }).eq("status", "waiting"),
      supabase.from("overtime").select("id", { count: "exact", head: true }).eq("status", "waiting"),
      supabase.from("shoot_expenses").select("id", { count: "exact", head: true }).is("approved", null),
      supabase.from("leaves").select("id", { count: "exact", head: true }).eq("status", "requested"),
    ]);
    waiting = counts.reduce((a, c) => a + (c.count ?? 0), 0);
  }

  const items: NavItem[] =
    me.role === "staff"
      ? [
          { href: "/my-shoots", label: "My shoots" },
          { href: "/my-tasks", label: "My tasks" },
          { href: "/ideas", label: "Ideas" },
          { href: "/reminders", label: "Reminders" },
          { href: "/my-pay", label: "My pay" },
          { href: "/notifications", label: "Notifications", badge: unread ?? 0 },
        ]
      : [
          { href: "/dashboard", label: "Dashboard" },
          { href: "/calendar", label: "Shoot calendar" },
          { href: "/shoots", label: "All shoots" },
          { href: "/my-shoots", label: "My shoots" },
          { href: "/tasks", label: "Tasks" },
          { href: "/my-tasks", label: "My tasks" },
          { href: "/ideas", label: "Ideas" },
          { href: "/reminders", label: "Reminders" },
          { href: "/clients", label: "Clients" },
          { href: "/packages", label: "Packages" },
          { href: "/invoices", label: "Bills & payments" },
          { href: "/equipment", label: "Equipment" },
          { href: "/leave", label: "Leave" },
          ...(me.role === "owner"
            ? [
                { href: "/salaries", label: "Salaries" },
                { href: "/approvals", label: "Approvals", badge: waiting },
                { href: "/team", label: "Team" },
                { href: "/settings", label: "Settings" },
              ]
            : [{ href: "/my-pay", label: "My pay" }]),
          { href: "/notifications", label: "Notifications", badge: unread ?? 0 },
        ];

  const footer = (
    <div className="border-t border-line pt-4">
      <p className="truncate text-sm font-semibold">{me.full_name}</p>
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{ROLE_LABEL[me.role]}</p>
      <form action={logout}>
        <button className="min-h-11 text-sm font-semibold text-muted underline-offset-4 hover:text-white hover:underline">
          Log out
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-r border-line px-4 py-6 lg:flex">
        <div>
          <Link href="/" className="mb-8 block px-3"><Logo /></Link>
          <nav aria-label="Main"><NavLinks items={items} /></nav>
        </div>
        {footer}
      </aside>

      {/* Mobile top bar with menu */}
      <header className="no-print sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur lg:hidden">
        <details className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 [&::-webkit-details-marker]:hidden">
            <Logo />
            <span className="flex min-h-11 items-center gap-2 rounded-md border border-line-strong px-3 text-[12px] font-bold uppercase tracking-[0.12em]">
              {unread ? <span className="size-2 rounded-full bg-white" aria-label={`${unread} unread`} /> : null}
              <span className="group-open:hidden">Menu</span>
              <span className="hidden group-open:inline">Close</span>
            </span>
          </summary>
          <nav aria-label="Main" className="space-y-4 border-t border-line px-4 py-4">
            <NavLinks items={items} onNavigate />
            {footer}
          </nav>
        </details>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-12">{children}</main>
    </div>
  );
}
