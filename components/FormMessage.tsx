export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-overdue/40 bg-overdue/10 px-4 py-3 text-sm text-overdue">
      {message}
    </p>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-md border border-line-strong bg-card-2 px-4 py-3 text-sm text-white">
      {children}
    </p>
  );
}
