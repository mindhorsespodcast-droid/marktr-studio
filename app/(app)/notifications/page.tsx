import Link from "next/link";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceStamp } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { btnSecondary, card } from "@/components/ui";
import { markNotificationsReadAction } from "../shoots/actions";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await getMe();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  const unread = (data ?? []).filter((n) => !n.is_read).length;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader kicker="Updates" title="Notifications"
        actions={unread ? <form action={markNotificationsReadAction}><button className={btnSecondary}>Mark all read</button></form> : undefined} />
      <ul className={`${card} divide-y divide-line`}>
        {(data ?? []).map((n) => (
          <li key={n.id}>
            <Link href={n.link ?? "#"} className="flex min-h-11 gap-3 p-4 hover:bg-card-2">
              <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-white"}`} />
              <span>
                <span className={`block text-sm ${n.is_read ? "text-muted" : "font-semibold"}`}>{n.message}</span>
                <span className="text-xs text-muted">{niceStamp(n.created_at)}{n.is_read ? "" : " · New"}</span>
              </span>
            </Link>
          </li>
        ))}
        {(!data || data.length === 0) && <li className="p-6 text-sm text-muted">No notifications yet.</li>}
      </ul>
    </div>
  );
}
