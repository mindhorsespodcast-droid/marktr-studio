import { requireAdmin } from "@/lib/auth";
import { todayIST } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { ShootForm } from "../ShootForm";
import { saveShootAction } from "../actions";
import { shootFormOptions } from "../options";

export const metadata = { title: "Book shoot" };

export default async function NewShootPage({ searchParams }: PageProps<"/shoots/new">) {
  await requireAdmin();
  const { client, date } = await searchParams;
  const opts = await shootFormOptions();
  return (
    <>
      <PageHeader kicker="Shoot calendar" title="Book a shoot" />
      <ShootForm
        action={saveShootAction.bind(null, null)}
        {...opts}
        values={{
          client_id: typeof client === "string" ? client : undefined,
          shoot_date: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIST(),
        }}
      />
    </>
  );
}
