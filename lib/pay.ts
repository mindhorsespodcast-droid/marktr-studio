// Salary helpers shared by the salary, approvals and "My pay" screens.
import { todayIST } from "@/lib/format";

export type PayLine = { kind: string; label: string; amount: number; ref?: string; outstanding?: number };
export type SalaryCalc = {
  month: string; days_in_month: number; has_pay_details: boolean;
  leave_days: number; paid_leave_allowance: number; unpaid_days: number; waiting: number;
  lines: PayLine[]; notes: string[]; payable: number;
};

export const LINE_GROUP: Record<string, string> = {
  fixed: "Fixed salary", client: "Client pay", shoot: "Per-shoot pay", overtime: "Overtime", bonus: "Bonus",
  expense: "Expense pay-back", leave: "Unpaid leave", advance: "Advance cut", adjustment: "Adjustment",
};

/** "2026-12" from ?m=, or this month. */
export function pickMonth(v: unknown) {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : todayIST().slice(0, 7);
}

export function monthInfo(m: string) {
  const [y, mo] = m.split("-").map(Number);
  const shift = (n: number) => new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
  return {
    first: `${m}-01`,
    last: new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10),
    prev: shift(-1),
    next: shift(1),
    label: monthLabel(`${m}-01`),
  };
}

export function monthLabel(d: string) {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d.slice(0, 10)}T00:00:00Z`));
}

/** 1.5 -> "1.5", 2 -> "2" */
export function n(v: number | string | null | undefined) {
  return String(Number(v ?? 0));
}

export function days(v: number | string) {
  const d = Number(v);
  return `${n(d)} ${d === 1 ? "day" : "days"}`;
}

export const LEAVE_LABEL = { requested: "Waiting", approved: "Approved", rejected: "Not approved" } as const;
export const APPROVAL_LABEL = { waiting: "Waiting", approved: "Approved", rejected: "Not approved" } as const;
