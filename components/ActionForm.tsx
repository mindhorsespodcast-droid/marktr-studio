"use client";
import { useEffect, useRef } from "react";
import { useFormAction } from "@/components/useFormAction";
import type { FormState } from "@/lib/forms";

/**
 * A small form for a server action: shows the error or "done" message under it,
 * greys out while saving, can ask "are you sure?" first, and can clear itself.
 */
export function ActionForm({
  action, children, className, confirm, reset = false,
}: {
  action: (p: FormState, fd: FormData) => Promise<FormState | void>;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  reset?: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(
    async (p: FormState, fd: FormData) => (await action(p, fd)) ?? {},
    {} as FormState,
  );
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (reset && state.ok) ref.current?.reset(); }, [state, reset]);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) { e.preventDefault(); return; }
        onSubmit(e);
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state.error && <p role="alert" className="w-full basis-full rounded-md border border-overdue/40 bg-overdue/10 px-3 py-2 text-sm text-overdue">{state.error}</p>}
      {state.ok && <p role="status" className="w-full basis-full text-sm text-muted">{state.ok}</p>}
    </form>
  );
}
