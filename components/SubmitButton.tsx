"use client";
import { btnPrimary } from "@/components/ui";

export function SubmitButton({
  children,
  pending = false,
  pendingText = "Saving...",
  className = btnPrimary,
  name,
  value,
}: {
  children: React.ReactNode;
  pending?: boolean;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  return (
    <button type="submit" disabled={pending} className={className} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}
