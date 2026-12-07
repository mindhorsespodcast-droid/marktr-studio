"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { btnPrimary, btnSecondary, card, h2, input, label } from "@/components/ui";
import { FormError } from "@/components/FormMessage";

type Expense = { key: number; description: string; amount: string; file: File | null };

/** Shrink big phone photos before upload (saves mobile data). Falls back to the original file. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size < 600_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    return blob ?? file;
  } catch {
    return file;
  }
}

export function MarkShotForm({ shootId, userId, start, end }: { shootId: string; userId: string; start: string; end: string }) {
  const router = useRouter();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();

  function update(key: number, patch: Partial<Expense>) {
    setExpenses((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    const fd = new FormData(e.currentTarget);
    const footage = String(fd.get("footage_link") ?? "").trim();
    const what = String(fd.get("what_was_shot") ?? "").trim();
    const actualStart = String(fd.get("actual_start"));
    const actualEnd = String(fd.get("actual_end"));
    if (!/^https?:\/\/\S+$/i.test(footage)) return setError("Please paste the footage link (Google Drive / Dropbox). It should start with https://");
    if (!what) return setError("Please write what was shot.");
    if (!actualStart || !actualEnd || actualEnd <= actualStart) return setError("End time must be after start time.");
    for (const x of expenses) {
      if (x.description.trim() && !(Number(x.amount) > 0)) return setError(`Please enter the amount for "${x.description}".`);
      if (!x.description.trim() && Number(x.amount) > 0) return setError("Please write what each expense was for.");
    }

    const supabase = createClient();
    try {
      const uploaded = [];
      for (const [i, x] of expenses.entries()) {
        if (!x.description.trim()) continue;
        let path: string | null = null;
        if (x.file) {
          setBusy(`Uploading bill photo ${i + 1}...`);
          const blob = await shrink(x.file);
          const ext = blob.type === "image/jpeg" ? "jpg" : (x.file.name.split(".").pop() ?? "jpg").toLowerCase();
          path = `${userId}/${shootId}-${Date.now()}-${i}.${ext}`;
          const { error: upErr } = await supabase.storage.from("bills").upload(path, blob, { contentType: blob.type || x.file.type });
          if (upErr) throw new Error("The bill photo didn't upload. Check your internet and try again (max 10 MB).");
        }
        uploaded.push({ description: x.description.trim(), amount: Number(x.amount), bill_photo_path: path });
      }

      setBusy("Saving...");
      const { error: rpcErr } = await supabase.rpc("mark_as_shot", {
        p_shoot_id: shootId,
        p_footage_link: footage,
        p_actual_start: actualStart,
        p_actual_end: actualEnd,
        p_what_was_shot: what,
        p_issues: String(fd.get("issues") ?? ""),
        p_cash_collected: Number(String(fd.get("cash_collected") ?? "0").replace(/[,₹\s]/g, "")) || 0,
        p_content_ideas: String(fd.get("content_ideas") ?? ""),
        p_expenses: uploaded,
      });
      if (rpcErr) throw new Error(rpcErr.code === "P0001" ? rpcErr.message : "Couldn't save. Check your internet and try again.");
      router.push(`/shoots/${shootId}?done=1`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(undefined);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <section className={`${card} space-y-5 p-5 sm:p-6`}>
        <div>
          <label htmlFor="footage_link" className={label}>Footage link *</label>
          <input id="footage_link" name="footage_link" type="url" inputMode="url" required placeholder="https://drive.google.com/..." className={input} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="actual_start" className={label}>Started at *</label>
            <input id="actual_start" name="actual_start" type="time" required defaultValue={start.slice(0, 5)} className={input} />
          </div>
          <div>
            <label htmlFor="actual_end" className={label}>Ended at *</label>
            <input id="actual_end" name="actual_end" type="time" required defaultValue={end.slice(0, 5)} className={input} />
          </div>
        </div>
        <div>
          <label htmlFor="what_was_shot" className={label}>What was shot *</label>
          <textarea id="what_was_shot" name="what_was_shot" rows={3} required placeholder="e.g. 3 reels, 20 product photos, 1 testimonial" className={input} />
        </div>
        <div>
          <label htmlFor="issues" className={label}>Any issues?</label>
          <textarea id="issues" name="issues" rows={2} placeholder="Late start, client changed plan, gear problem..." className={input} />
        </div>
        <div>
          <label htmlFor="cash_collected" className={label}>Cash collected from client (₹)</label>
          <input id="cash_collected" name="cash_collected" inputMode="numeric" placeholder="0" className={input} />
        </div>
        <div>
          <label htmlFor="content_ideas" className={label}>Content ideas</label>
          <textarea id="content_ideas" name="content_ideas" rows={2} placeholder="Ideas for next time" className={input} />
        </div>
      </section>

      <section className={`${card} space-y-4 p-5 sm:p-6`}>
        <h2 className={h2}>Expenses</h2>
        {expenses.length === 0 && <p className="text-sm text-muted">Travel, props, food... add each one with a bill photo.</p>}
        {expenses.map((x, i) => (
          <fieldset key={x.key} className="space-y-3 rounded-md border border-line p-4">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Expense {i + 1}</legend>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label htmlFor={`d${x.key}`} className={label}>For</label>
                <input id={`d${x.key}`} value={x.description} onChange={(e) => update(x.key, { description: e.target.value })} placeholder="Auto fare" className={input} />
              </div>
              <div>
                <label htmlFor={`a${x.key}`} className={label}>₹</label>
                <input id={`a${x.key}`} value={x.amount} inputMode="decimal" onChange={(e) => update(x.key, { amount: e.target.value })} placeholder="0" className={input} />
              </div>
            </div>
            <div>
              <label htmlFor={`f${x.key}`} className={label}>Bill photo</label>
              <input id={`f${x.key}`} type="file" accept="image/*,application/pdf" capture="environment"
                onChange={(e) => update(x.key, { file: e.target.files?.[0] ?? null })}
                className="block w-full text-sm text-muted file:mr-3 file:min-h-11 file:rounded-md file:border-0 file:bg-white file:px-4 file:text-sm file:font-bold file:text-black" />
            </div>
            <button type="button" onClick={() => setExpenses((xs) => xs.filter((y) => y.key !== x.key))} className="min-h-11 text-sm text-muted underline">
              Remove
            </button>
          </fieldset>
        ))}
        <button type="button" onClick={() => setExpenses((xs) => [...xs, { key: Date.now(), description: "", amount: "", file: null }])} className={btnSecondary}>
          + Add expense
        </button>
      </section>

      <FormError message={error} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={Boolean(busy)} className={`${btnPrimary} w-full sm:w-auto`}>{busy ?? "Mark as Shot"}</button>
        <Link href={`/shoots/${shootId}`} className={`${btnSecondary} w-full sm:w-auto`}>Cancel</Link>
      </div>
    </form>
  );
}
