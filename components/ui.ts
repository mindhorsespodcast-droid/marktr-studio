// Shared class names so every screen looks the same (matches marktr website).
const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-[13px] font-bold uppercase tracking-[0.08em] transition disabled:cursor-not-allowed disabled:opacity-50";

export const btnPrimary = `${btnBase} bg-white text-black hover:bg-neutral-200`;
export const btnSecondary = `${btnBase} border border-line-strong text-white hover:border-white`;
export const btnGhost =
  "inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-medium text-muted hover:text-white";
export const btnDanger = `${btnBase} border border-overdue/50 text-overdue hover:bg-overdue/10`;

export const card = "rounded-xl border border-line bg-card";
export const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.2em] text-muted";
export const h1 = "text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl";
export const h2 = "text-lg font-extrabold uppercase tracking-tight";

export const label = "mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted";
export const input =
  "block min-h-11 w-full rounded-md border border-line-strong bg-bg px-3 py-2 text-base text-white placeholder:text-neutral-600 focus:border-white focus:outline-none sm:text-sm";

export const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.16em] text-muted";
export const td = "px-4 py-3 text-sm";
