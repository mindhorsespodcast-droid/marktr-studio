"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()}
      className="inline-flex min-h-11 items-center rounded-md bg-black px-5 text-[13px] font-bold uppercase tracking-[0.08em] text-white">
      Print / Save as PDF
    </button>
  );
}
