"use client";
import { useFormAction } from "@/components/useFormAction";
import { useEffect, useRef } from "react";
import type { FormState } from "@/lib/forms";
import { input, label } from "@/components/ui";
import { FormError, Notice } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function EquipmentForm({ action }: { action: (p: FormState, fd: FormData) => Promise<FormState> }) {
  const { state, onSubmit, pending } = useFormAction(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-3">
      <div><label htmlFor="name" className={label}>Name *</label><input id="name" name="name" required placeholder="Sony A7 IV" className={input} /></div>
      <div>
        <label htmlFor="category" className={label}>Type</label>
        <input id="category" name="category" list="cats" placeholder="Camera" className={input} />
        <datalist id="cats">{["Camera", "Lens", "Light", "Audio", "Gimbal", "Drone", "Tripod", "Other"].map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      <div><label htmlFor="serial_no" className={label}>Serial no.</label><input id="serial_no" name="serial_no" className={input} /></div>
      <div className="space-y-3 sm:col-span-3">
        <FormError message={state.error} />
        {state.ok && <Notice>{state.ok}</Notice>}
        <SubmitButton pending={pending}>Add equipment</SubmitButton>
      </div>
    </form>
  );
}
