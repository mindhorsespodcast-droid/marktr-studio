"use client";
import { useEffect, useRef } from "react";
import { useFormAction } from "@/components/useFormAction";
import type { FormState } from "@/lib/forms";
import { PAYMENT_MODE_LABEL } from "@/lib/money";
import { input, label } from "@/components/ui";
import { FormError, Notice } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function PaymentForm({ action, balance, today }: { action: (p: FormState, fd: FormData) => Promise<FormState>; balance: number; today: string }) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="amount" className={label}>Amount received (₹) *</label>
        <input id="amount" name="amount" inputMode="decimal" required defaultValue={balance || ""} className={input} />
      </div>
      <div>
        <label htmlFor="paid_on" className={label}>Date *</label>
        <input id="paid_on" name="paid_on" type="date" required defaultValue={today} max={today} className={input} />
      </div>
      <div>
        <label htmlFor="mode" className={label}>Mode</label>
        <select id="mode" name="mode" defaultValue="upi" className={input}>
          {Object.entries(PAYMENT_MODE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="reference" className={label}>Reference (UPI ref / cheque no.)</label>
        <input id="reference" name="reference" className={input} />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
        <input type="checkbox" name="is_advance" className="size-4 accent-white" /> This is an advance
      </label>
      <div className="space-y-3 sm:col-span-2">
        <FormError message={state.error} />
        {state.ok && <Notice>{state.ok}</Notice>}
        <SubmitButton pending={pending}>Record payment</SubmitButton>
      </div>
    </form>
  );
}
