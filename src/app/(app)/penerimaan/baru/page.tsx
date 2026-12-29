import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { isoDate, positiveInt } from "@/lib/format";
import { todayIso } from "@/lib/numbering";
import { requireUser } from "@/lib/session";
import { itemOptions } from "@/services/items";
import { warehouseOptions } from "@/services/master";
import { pendingLine } from "@/services/receipts";
import { ReceiptForm } from "../receipt-form";

export const metadata: Metadata = { title: "Catat barang masuk" };

export default async function NewReceiptPage({ searchParams }: PageProps<"/penerimaan/baru">) {
  const user = await requireUser("stok.kelola");
  const { baris } = await searchParams;
  const lineId = positiveInt(baris);
  const [items, warehouses, line] = await Promise.all([itemOptions(user), warehouseOptions(user), lineId ? pendingLine(user, lineId) : null]);
  if (baris !== undefined && !line) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Catat barang masuk" note={line ? `${line.name}, donasi ${line.donation.donorName} (${line.donation.number})` : "Barang donasi diterima dari menu Donasi setelah disetujui bendahara."} />
      <div className="panel p-5 sm:p-6">
        <ReceiptForm items={items} warehouses={warehouses} today={todayIso()}
          line={line ? { id: line.id, quantity: line.quantity, unit: line.unit, condition: line.condition, expiresAt: isoDate(line.expiresAt), receivedAt: isoDate(line.donation.arrivedAt) } : undefined} />
      </div>
    </div>
  );
}
