"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; badge?: number };

export function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: boolean }) {
  const path = usePathname();
  return (
    <ul className="space-y-1">
      {items.map((it) => {
        const active = path === it.href || path.startsWith(`${it.href}/`);
        return (
          <li key={it.href}>
            <Link
              href={it.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate ? (e) => e.currentTarget.closest("details")?.removeAttribute("open") : undefined}
              className={`flex min-h-11 items-center justify-between rounded-md px-3 text-sm font-semibold transition ${
                active ? "bg-white text-black" : "text-muted hover:bg-card-2 hover:text-white"
              }`}
            >
              {it.label}
              {it.badge ? (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? "bg-black text-white" : "bg-white text-black"}`}>
                  {it.badge}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
