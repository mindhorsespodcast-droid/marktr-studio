"use client";
import { useActionState, useTransition, type FormEvent } from "react";

/**
 * Like useActionState, but the form keeps what you typed when there's an error
 * or a warning (React would otherwise clear the form after every submit).
 */
export function useFormAction<S extends object>(action: (prev: S, fd: FormData) => Promise<S>, initial: S) {
  const [state, run, pending] = useActionState<S, FormData>(action, initial as Awaited<S>);
  const [, startTransition] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => run(fd));
  }
  return { state, onSubmit, pending };
}
