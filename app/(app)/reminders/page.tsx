import { getMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { niceStamp, todayIST } from "@/lib/format";
import { REPEAT_LABEL } from "@/lib/tasks";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/ActionForm";
import { btnPrimary, card, eyebrow, h2, input, label } from "@/components/ui";
import { addReminderAction, deleteReminderAction } from "./actions";

export const metadata = { title: "Reminders" };

export default async function RemindersPage() {
  const me = await getMe();
  const isAdmin = me.role !== "staff";
  const supabase = await createClient();
  const [{ data: reminders }, { data: people }] = await Promise.all([
    supabase.from("reminders").select("id, message, remind_at, repeat, sent_at, created_by, for_user").order("remind_at"),
    supabase.from("profiles").select("id, full_name, is_active").order("full_name"),
  ]);
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const upcoming = (reminders ?? []).filter((r) => !r.sent_at);
  const sent = (reminders ?? []).filter((r) => r.sent_at).reverse().slice(0, 10);

  const row = (r: NonNullable<typeof reminders>[number]) => (
    <li key={r.id} className={`${card} flex items-start justify-between gap-3 p-4`}>
      <div className="min-w-0">
        <p className="break-words font-semibold">{r.message}</p>
        <p className="mt-1 text-sm text-muted">
          {niceStamp(r.sent_at ?? r.remind_at)} · {REPEAT_LABEL[r.repeat]}
          {r.for_user !== me.id && <> · for {name.get(r.for_user) ?? "someone"}</>}
          {r.created_by !== me.id && <> · from {name.get(r.created_by) ?? "someone"}</>}
        </p>
      </div>
      <ActionForm action={deleteReminderAction.bind(null, r.id)} confirm="Remove this reminder?">
        <button className="min-h-11 shrink-0 px-2 text-sm text-muted underline">Remove</button>
      </ActionForm>
    </li>
  );

  return (
    <>
      <PageHeader kicker="Never forget" title="Reminders" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section>
            <h2 className={`${h2} mb-3`}>Coming up</h2>
            <ul className="space-y-3">
              {upcoming.map(row)}
              {upcoming.length === 0 && <li className={`${card} p-6 text-sm text-muted`}>No reminders set.</li>}
            </ul>
          </section>
          {sent.length > 0 && (
            <section>
              <h2 className={`${eyebrow} mb-3`}>Already sent</h2>
              <ul className="space-y-3 opacity-70">{sent.map(row)}</ul>
            </section>
          )}
          <p className="text-xs text-muted">Reminders arrive in your notifications (the bell) within 5 minutes of the time. Everyone also gets a 9 am summary of shoots and tasks.</p>
        </div>

        <section className={`${card} order-first h-fit p-5 sm:p-6 lg:order-none`}>
          <h2 className={`${h2} mb-5`}>New reminder</h2>
          <ActionForm action={addReminderAction} reset className="space-y-4">
            <div><label htmlFor="message" className={label}>Remind about *</label><input id="message" name="message" required maxLength={200} placeholder="Send invoice to Chai Point" className={input} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0"><label htmlFor="date" className={label}>Date *</label><input id="date" name="date" type="date" required defaultValue={todayIST()} className={input} /></div>
              <div className="min-w-0"><label htmlFor="time" className={label}>Time *</label><input id="time" name="time" type="time" required defaultValue="09:00" className={input} /></div>
            </div>
            <div>
              <label htmlFor="repeat" className={label}>Repeat</label>
              <select id="repeat" name="repeat" defaultValue="none" className={input}>
                {Object.entries(REPEAT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {isAdmin && (
              <div>
                <label htmlFor="for_user" className={label}>For</label>
                <select id="for_user" name="for_user" defaultValue={me.id} className={input}>
                  {(people ?? []).filter((p) => p.is_active).map((p) => <option key={p.id} value={p.id}>{p.id === me.id ? "Me" : p.full_name}</option>)}
                </select>
              </div>
            )}
            <button className={btnPrimary}>Set reminder</button>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
