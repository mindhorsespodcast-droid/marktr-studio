import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";

// Home: Owner/Manager go to the dashboard, staff to their own shoots.
export default async function Home() {
  const me = await getMe();
  redirect(me.role === "staff" ? "/my-shoots" : "/dashboard");
}
