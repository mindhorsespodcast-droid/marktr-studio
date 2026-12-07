"use client";
import { useEffect, useRef } from "react";
import { useFormAction } from "@/components/useFormAction";
import type { FormState } from "@/lib/forms";
import { input, label } from "@/components/ui";
import { FormError, Notice } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function AddPersonForm({ action }: { action: (p: FormState, fd: FormData) => Promise<FormState> }) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <div><label htmlFor="full_name" className={label}>Full name *</label><input id="full_name" name="full_name" required className={input} /></div>
      <div><label htmlFor="email" className={label}>Email (their login) *</label><input id="email" name="email" type="email" required className={input} /></div>
      <div><label htmlFor="phone" className={label}>Phone</label><input id="phone" name="phone" type="tel" className={input} /></div>
      <div>
        <label htmlFor="role" className={label}>Role</label>
        <select id="role" name="role" defaultValue="staff" className={input}>
          <option value="staff">Staff: only their own shoots</option>
          <option value="manager">Manager: clients, calendar, payments (no salaries)</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="password" className={label}>Temporary password *</label>
        <input id="password" name="password" type="text" minLength={8} required autoComplete="off" className={`${input} sm:max-w-sm`} />
        <p className="mt-2 text-sm text-muted">At least 8 characters. Send it to them on WhatsApp, not in a group.</p>
      </div>
      <div className="space-y-3 sm:col-span-2">
        <FormError message={state.error} />
        {state.ok && <Notice>{state.ok}</Notice>}
        <SubmitButton pending={pending}>Add person</SubmitButton>
      </div>
    </form>
  );
}

export function ResetPasswordForm({ action }: { action: (p: FormState, fd: FormData) => Promise<FormState> }) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-wrap items-start gap-2">
      <label className="sr-only" htmlFor="np">New password</label>
      <input id="np" name="password" type="text" minLength={8} placeholder="New password" autoComplete="off" className={`${input} min-w-0 max-w-48 flex-1`} />
      <SubmitButton pending={pending} className="min-h-11 rounded-md border border-line-strong px-3 text-sm font-semibold">Set</SubmitButton>
      {state.error && <p className="w-full text-sm text-overdue">{state.error}</p>}
      {state.ok && <p className="w-full text-sm">{state.ok}</p>}
    </form>
  );
}
