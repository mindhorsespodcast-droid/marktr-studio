// Money helpers: rupees in words (Indian system), payment states, WhatsApp reminder.
import { niceDate, rupees } from "@/lib/format";

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}
function threeDigits(n: number) {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? twoDigits(r) : ""].filter(Boolean).join(" ");
}

/** 125000 -> "Rupees One Lakh Twenty Five Thousand Only" */
export function rupeesInWords(amount: number) {
  let n = Math.round(Math.abs(amount));
  if (n === 0) return "Rupees Zero Only";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return `Rupees ${parts.join(" ")} Only`;
}

export type PaymentState = "draft" | "unpaid" | "part_paid" | "paid" | "overdue" | "cancelled";
export const PAYMENT_STATE_LABEL: Record<PaymentState, string> = {
  draft: "Draft", unpaid: "Unpaid", part_paid: "Part paid", paid: "Paid", overdue: "Overdue", cancelled: "Cancelled",
};
export const PAYMENT_MODE_LABEL: Record<string, string> = {
  upi: "UPI", cash: "Cash", bank_transfer: "Bank transfer", cheque: "Cheque", card: "Card", other: "Other",
};

/** 10-digit Indian mobile -> wa.me number with 91, or null */
export function waNumber(phone: string | null | undefined) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 12 && d.startsWith("91")) return d;
  if (d.length === 11 && d.startsWith("0")) return `91${d.slice(1)}`;
  return null;
}

export function reminderMessage(o: {
  contact: string | null; client: string; invoiceNo: string; issueDate: string; dueDate: string;
  balance: number; upi: string | null; agency: string; overdue: boolean;
}) {
  const hi = o.contact ? `Hi ${o.contact.split(" ")[0]}` : `Hi ${o.client} team`;
  return [
    `${hi}, a gentle reminder from ${o.agency}.`,
    ``,
    `Bill ${o.invoiceNo} dated ${niceDate(o.issueDate, { weekday: false })}`,
    `Amount due: ${rupees(o.balance)}`,
    o.overdue ? `This was due on ${niceDate(o.dueDate, { weekday: false })}.` : `Due date: ${niceDate(o.dueDate, { weekday: false })}`,
    o.upi ? `\nYou can pay by UPI to: ${o.upi}` : ``,
    ``,
    `Please share the payment screenshot once done. Thank you!`,
    `- Team ${o.agency}`,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

export function waLink(phone: string | null | undefined, text: string) {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}
