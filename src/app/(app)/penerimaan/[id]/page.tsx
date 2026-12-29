import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Attachments, CodeTag, Details, PageHeader } from "@/components/ui";
import { ALLOCATION_LABEL, CONDITION_LABEL, formatDate, formatDateTime, positiveInt, SOURCE_LABEL } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getReceipt } from "@/services/receipts";

export const metadata: Metadata = { title: "Detail penerimaan" };

export default async function ReceiptPage({ params }: PageProps<"/penerimaan/[id]">) {
  const user = await requireUser("stok.lihat");
  const id = positiveInt((await params).id);
  const r = id ? await getReceipt(user, id) : null;
  if (!r) notFound();
  const link = "text-pine-700 underline underline-offset-4";
  const donation = r.donationLine?.donation;
  return (
    <div className="max-w-3xl">
      <PageHeader title={`${r.quantity.toLocaleString("id-ID")} ${r.item.unit} ${r.item.name}`} note={r.number}><Link href="/penerimaan" className="btn btn-quiet">Semua penerimaan</Link></PageHeader>
      <div className="panel p-5 sm:p-6">
        <Details rows={[
          ["Barang", <Link key="b" href={`/barang/${r.item.id}`} className={link}>{r.item.name}</Link>],
          ["Sumber", [SOURCE_LABEL[r.source], r.sourceName].filter(Boolean).join(", ")],
          donation ? ["Donasi", <Link key="d" href={`/donasi/${donation.id}`} className={link}>{donation.number}</Link>] : null,
          ["Tanggal penerimaan", formatDate(r.receivedAt)],
          ["Lokasi", r.warehouse.name],
          r.purchaseYear ? ["Tahun pembelian", r.purchaseYear] : null,
          ["Peruntukan", ALLOCATION_LABEL[r.allocation]],
          ["Kondisi saat diterima", CONDITION_LABEL[r.condition]],
          r.expiresAt ? ["Kedaluwarsa", formatDate(r.expiresAt)] : null,
          ["Dicatat oleh", `${r.createdBy.name}, ${formatDateTime(r.createdAt)}`],
          ["Keterangan", r.note],
        ]} />
        {r.lots.length > 0 && (
          <div className="mt-5 border-t border-line pt-5">
            <h2 className="mb-3 font-bold">Kode unit</h2>
            <ul className="space-y-2">{r.lots.map((l) => <li key={l.id}><Link href={`/unit/${l.id}`}><CodeTag>{l.unitCode}</CodeTag></Link> {l.label} {l.serialNumber && <span className="text-sm">Seri {l.serialNumber}</span>}</li>)}</ul>
          </div>
        )}
        <Attachments files={r.attachments} />
      </div>
    </div>
  );
}
