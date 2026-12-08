// Labels for tasks, edits, ideas and reminders.
export const TASK_STATUSES = ["todo", "in_progress", "in_review", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do", in_progress: "In progress", in_review: "In review", done: "Done",
};
export const TASK_TYPE_LABEL: Record<string, string> = { edit: "Edit", post: "Post", design: "Design", other: "Other" };
export const PRIORITY_LABEL: Record<string, string> = { normal: "Normal", high: "High", urgent: "Urgent" };

/** The 4 kinds of edits a package includes each month. */
export const EDIT_KINDS = [
  { key: "reels", label: "Reels", short: "Reels" },
  { key: "videos", label: "Videos / Ads", short: "Videos" },
  { key: "photos", label: "Photos", short: "Photos" },
  { key: "posts", label: "Posts / Designs", short: "Posts" },
] as const;
export type EditKind = (typeof EDIT_KINDS)[number]["key"];
export type EditRow = { client_id: string; kind: string; included: number; carried_in: number; delivered: number; remaining: number };

export const IDEA_FORMAT_LABEL: Record<string, string> = {
  reel: "Reel", post: "Post", story: "Story", ad: "Ad", campaign: "Campaign", other: "Other",
};
export const IDEA_STATUS_LABEL: Record<string, string> = {
  new: "New", approved: "Approved", planned: "Planned", used: "Used", dropped: "Dropped",
};
export const REPEAT_LABEL: Record<string, string> = { none: "Once", daily: "Every day", weekly: "Every week", monthly: "Every month" };

/** Overdue = not done and the deadline has passed. */
export function taskOverdue(t: { status: string; deadline: string | null }, today: string) {
  return t.status !== "done" && !!t.deadline && t.deadline < today;
}

/** Group edit summary rows by client: Map<client_id, rows in EDIT_KINDS order>. */
export function editsByClient(rows: EditRow[] | null | undefined) {
  const map = new Map<string, EditRow[]>();
  for (const k of EDIT_KINDS) {
    for (const r of rows ?? []) if (r.kind === k.key) map.set(r.client_id, [...(map.get(r.client_id) ?? []), r]);
  }
  return map;
}
/** 1 -> "1 video", 3 -> "3 videos" */
export function editCount(n: number, kind: string) {
  const word = (EDIT_KINDS.find((k) => k.key === kind)?.short ?? kind).toLowerCase();
  return `${n} ${n === 1 ? word.replace(/s$/, "") : word}`;
}
/** ["7 reels", "12 photos"] (only kinds with something left). */
export function editsLeftList(rows: EditRow[] | undefined) {
  return (rows ?? []).filter((r) => r.remaining > 0).map((r) => editCount(r.remaining, r.kind));
}
export function editsLeftText(rows: EditRow[] | undefined) {
  return editsLeftList(rows).join(" · ");
}
