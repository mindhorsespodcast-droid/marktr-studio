import { Logo } from "@/components/Logo";
import { eyebrow } from "@/components/ui";
import { Notice } from "@/components/FormMessage";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { off } = await searchParams;
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-12">
      {/* dotted grid, like the website hero */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#2a2a2a_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="relative w-full max-w-sm">
        <div className="mb-10"><Logo size="lg" /></div>
        <p className={`${eyebrow} mb-3 flex items-center gap-2`}><span aria-hidden>✦</span>Marktr Studio</p>
        <h1 className="mb-8 text-4xl font-extrabold uppercase leading-[0.95] tracking-tight">
          Welcome<br /><span className="text-neutral-500">back.</span>
        </h1>
        {off && <div className="mb-5"><Notice>Your account is switched off. Please contact the owner.</Notice></div>}
        <LoginForm />
        <p className="mt-6 text-sm text-muted">No account? Ask the owner to add you from the Team page.</p>
      </div>
    </main>
  );
}
