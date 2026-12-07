import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceDate, niceTime } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { MarkShotForm } from "./MarkShotForm";

export const metadata = { title: "Mark as Shot" };

export default async function MarkShotPage({ params }: PageProps<"/shoots/[id]/mark-shot">) {
  const me = await getMe();
  const { id } = await params;
  const supabase = await createClient();
  // Staff: only their own shoots (the view enforces it). Owner/Manager: any shoot.
  const { data: own } = await supabase.from("my_shoots").select("id, client_name, shoot_date, start_time, end_time, status").eq("id", id).maybeSingle();
  let shoot = own;
  if (!shoot && me.role !== "staff") {
    const { data } = await supabase.from("shoots").select("id, shoot_date, start_time, end_time, status, clients(business_name)").eq("id", id).maybeSingle();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (data) shoot = { ...data, client_name: (data.clients as any)?.business_name };
  }
  if (!shoot) notFound();
  if (shoot.status !== "pending") redirect(`/shoots/${id}`);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader kicker={`${niceDate(shoot.shoot_date)} · ${niceTime(shoot.start_time)}`} title={`Mark as Shot`} />
      <p className="-mt-4 mb-6 text-lg font-semibold">{shoot.client_name}</p>
      <MarkShotForm shootId={id} userId={me.id} start={shoot.start_time} end={shoot.end_time} />
    </div>
  );
}
