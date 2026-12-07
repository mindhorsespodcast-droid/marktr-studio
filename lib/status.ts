// Shoot status: names, order and colours.
// Colour is ONLY used for status: yellow = pending, green = shot, red = overdue.
export const SHOOT_STATUSES = ["pending", "shot", "editing", "client_review", "delivered", "cancelled"] as const;
export type ShootStatus = (typeof SHOOT_STATUSES)[number];

export const STATUS_LABEL: Record<ShootStatus, string> = {
  pending: "Pending",
  shot: "Shot",
  editing: "Editing",
  client_review: "Client Review",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** The next step in the flow (Shot -> Editing -> Client Review -> Delivered). */
export const NEXT_STATUS: Partial<Record<ShootStatus, ShootStatus>> = {
  shot: "editing",
  editing: "client_review",
  client_review: "delivered",
};

export type Tone = "pending" | "shot" | "overdue" | "neutral" | "muted";

export function isOverdue(status: ShootStatus, date: string, today: string) {
  return status === "pending" && date < today;
}

export function statusTone(status: ShootStatus, date: string, today: string): Tone {
  if (isOverdue(status, date, today)) return "overdue";
  if (status === "pending") return "pending";
  if (status === "shot") return "shot";
  if (status === "cancelled") return "muted";
  return "neutral";
}

export const PAYMENT_LABEL: Record<string, string> = {
  included_in_package: "In package",
  unpaid: "Unpaid",
  advance_paid: "Advance paid",
  paid: "Paid",
};

export const ROLE_LABEL = { owner: "Owner", manager: "Manager", staff: "Staff" } as const;
