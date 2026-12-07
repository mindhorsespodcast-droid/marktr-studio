import { requireAdmin } from "@/lib/auth";
import { todayIST } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { InvoiceForm } from "../InvoiceForm";
import { saveInvoiceAction } from "../actions";
import { billOptions } from "../options";

export const metadata = { title: "Create bill" };

export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  await requireAdmin();
  const { client } = await searchParams;
  const { clients, settings } = await billOptions();
  return (
    <>
      <PageHeader kicker="Bill generator" title="Create bill" />
      <InvoiceForm action={saveInvoiceAction.bind(null, null)} clients={clients} settings={settings}
        values={{ issue_date: todayIST(), client_id: typeof client === "string" ? client : undefined }} />
    </>
  );
}
