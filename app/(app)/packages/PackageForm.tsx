"use client";
import { useFormAction } from "@/components/useFormAction";
import { useEffect, useRef } from "react";
import type { FormState } from "@/lib/forms";
import { input, label } from "@/components/ui";
import { EDIT_KINDS } from "@/lib/tasks";
import { FormError, Notice } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

type Pkg = { name: string; price: number; shoots_per_month: number; deliverables: string | null; revisions: number; is_active: boolean;
  reels_per_month: number; videos_per_month: number; photos_per_month: number; posts_per_month: number };

export function PackageForm({ action, pkg }: { action: (p: FormState, fd: FormData) => Promise<FormState>; pkg?: Pkg }) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && !pkg) ref.current?.reset(); }, [state, pkg]);
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="name" className={label}>Package name *</label>
        <input id="name" name="name" required defaultValue={pkg?.name} placeholder="e.g. Growth" className={input} />
      </div>
      <div>
        <label htmlFor="price" className={label}>Price (₹ per month)</label>
        <input id="price" name="price" inputMode="numeric" defaultValue={pkg?.price ?? ""} placeholder="45000" className={input} />
      </div>
      <div>
        <label htmlFor="shoots_per_month" className={label}>Shoots per month</label>
        <input id="shoots_per_month" name="shoots_per_month" type="number" min={0} defaultValue={pkg?.shoots_per_month ?? 4} className={input} />
      </div>
      <div>
        <label htmlFor="revisions" className={label}>Revisions included</label>
        <input id="revisions" name="revisions" type="number" min={0} defaultValue={pkg?.revisions ?? 2} className={input} />
      </div>
      <fieldset className="sm:col-span-2">
        <legend className={label}>Edits included each month (used to count edits left)</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {EDIT_KINDS.map((k) => (
            <div key={k.key} className="min-w-0">
              <label htmlFor={`${k.key}_per_month`} className="mb-1 block text-xs text-muted">{k.label}</label>
              <input id={`${k.key}_per_month`} name={`${k.key}_per_month`} type="number" min={0} defaultValue={pkg?.[`${k.key}_per_month`] ?? 0} className={input} />
            </div>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <label htmlFor="deliverables" className={label}>Deliverables</label>
        <textarea id="deliverables" name="deliverables" rows={3} defaultValue={pkg?.deliverables ?? ""} placeholder="8 reels, 20 edited photos" className={input} />
      </div>
      {pkg && (
        <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
          <input type="checkbox" name="is_active" defaultChecked={pkg.is_active} className="size-4 accent-white" /> Active (can be given to clients)
        </label>
      )}
      <div className="space-y-3 sm:col-span-2">
        <FormError message={state.error} />
        {state.ok && <Notice>{state.ok}</Notice>}
        <SubmitButton pending={pending}>{pkg ? "Save changes" : "Add package"}</SubmitButton>
      </div>
    </form>
  );
}
