"use client";
import { useFormAction } from "@/components/useFormAction";
import type { FormState } from "@/lib/forms";
import { btnSecondary, input, label } from "@/components/ui";
import { FormError, Notice } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function ChangePackageForm({
  action,
  packages,
  today,
  hasCurrent,
}: {
  action: (p: FormState, fd: FormData) => Promise<FormState>;
  packages: { id: string; name: string; shoots_per_month: number }[];
  today: string;
  hasCurrent: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  return (
    <details className="group mt-4">
      <summary className={`${btnSecondary} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {hasCurrent ? "Change package" : "Add package"}
      </summary>
      <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="package_id" className={label}>New package</label>
          <select id="package_id" name="package_id" required className={input} defaultValue="">
            <option value="" disabled>Select</option>
            {packages.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.shoots_per_month}/month</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="start_date" className={label}>Starts on</label>
          <input id="start_date" name="start_date" type="date" required defaultValue={today} className={input} />
        </div>
        <div>
          <label htmlFor="monthly_price" className={label}>Custom price (₹/month)</label>
          <input id="monthly_price" name="monthly_price" inputMode="numeric" placeholder="Package price" className={input} />
        </div>
        <div>
          <label htmlFor="pk_notes" className={label}>Note</label>
          <input id="pk_notes" name="notes" placeholder="e.g. Upgraded for festive season" className={input} />
        </div>
        <div className="space-y-3 sm:col-span-2">
          <FormError message={state.error} />
          {state.ok && <Notice>{state.ok}</Notice>}
          <SubmitButton pending={pending}>Save package</SubmitButton>
          {hasCurrent && <p className="text-sm text-muted">The current package will end the day before the new one starts.</p>}
        </div>
      </form>
    </details>
  );
}
