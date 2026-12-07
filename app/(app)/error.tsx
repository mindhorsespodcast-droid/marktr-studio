"use client";
import { btnSecondary } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-20 text-center">
      <p className="mb-2 text-3xl font-extrabold uppercase">Something went wrong</p>
      <p className="mb-6 text-muted">Check your internet connection and try again. If it keeps happening, tell the owner.</p>
      <button onClick={reset} className={btnSecondary}>Try again</button>
    </div>
  );
}
