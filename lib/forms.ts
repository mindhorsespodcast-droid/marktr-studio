// Small helpers for reading form fields.
export function text(fd: FormData, key: string): string | null {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? null : v;
}
export function num(fd: FormData, key: string, fallback = 0): number {
  const v = Number(String(fd.get(key) ?? "").replace(/[,₹\s]/g, ""));
  return Number.isFinite(v) ? v : fallback;
}
export function bool(fd: FormData, key: string) {
  return fd.get(key) === "on" || fd.get(key) === "true";
}

export type FormState = { error?: string; ok?: string };

/** Turn database errors into plain English. */
export function friendlyDbError(err: { message?: string; code?: string } | null): string {
  if (!err) return "Something went wrong. Please try again.";
  const m = err.message ?? "";
  if (m.includes("gst_number")) return "That GST number doesn't look right. It should be 15 characters, like 27ABCDE1234F1Z5.";
  if (m.includes("end_time") || m.includes("shoots_check")) return "End time must be after start time.";
  if (err.code === "42501" || m.includes("row-level security")) return "You don't have permission to do that.";
  if (err.code === "23503") return "This is still used somewhere else, so it can't be removed. Mark it inactive instead.";
  // Our own database messages are already plain English
  if (err.code === "P0001") return m;
  return "Something went wrong saving this. Please check the fields and try again.";
}
