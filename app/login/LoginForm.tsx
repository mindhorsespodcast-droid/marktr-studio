"use client";
import { useActionState } from "react";
import { login, type LoginState } from "./actions";
import { btnPrimary, input, label } from "@/components/ui";
import { FormError } from "@/components/FormMessage";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <div>
        <label htmlFor="email" className={label}>Email</label>
        <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required
          defaultValue={state.email} className={input} placeholder="you@marktr.in" />
      </div>
      <div>
        <label htmlFor="password" className={label}>Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
      </div>
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? "Logging in..." : <>Log in <span aria-hidden>↗</span></>}
      </button>
    </form>
  );
}
