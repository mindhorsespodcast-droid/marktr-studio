import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";

// Home: Owner/Manager go to the calendar (dashboard arrives in Phase 2), staff to their shoots.
export default async function Home() {
  const me = await getMe();
  redirect(me.role === "staff" ? "/my-shoots" : "/calendar");
}
