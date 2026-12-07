// Everything shown in India time and rupees.
export const TZ = "Asia/Kolkata";

export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export function rupees(n: number | string | null | undefined) {
  return inr.format(Number(n ?? 0));
}

/** "2026-12-07" -> "Mon, 7 Dec 2026" */
export function niceDate(d: string, opts: { year?: boolean; weekday?: boolean } = {}) {
  const [y, m, day] = d.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: opts.weekday === false ? undefined : "short",
    day: "numeric",
    month: "short",
    year: opts.year === false ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, day)));
}

/** "14:30:00" -> "2:30 pm" */
export function niceTime(t: string | null | undefined) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Timestamp -> "7 Dec, 2:30 pm" in India time */
export function niceStamp(ts: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: TZ,
  }).format(new Date(ts));
}

export function addDays(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + n));
  return dt.toISOString().slice(0, 10);
}
