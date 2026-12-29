import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveItemAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/form";
import { ActivityList, CodeTag, PageHeader } from "@/components/ui";
import { formatDateTime, positiveInt, TRACKING_LABEL } from "@/lib/format";
import { classCode, pad } from "@/lib/item-code";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { entityHistory } from "@/services/activity";
import { getItem } from "@/services/items";
import { stockSummary } from "@/services/stock";
import { StockPanel } from "./stock-panel";

export const metadata: Metadata = { title: "Detail barang" };

export default async function ItemPage({ params }: PageProps<"/barang/[id]">) {
  const user = await requireUser();
  const id = positiveInt((await params).id);
  const item = id ? await getItem(user, id) : null;
  if (!item) notFound();
  const history = can(user, "aktivitas.lihat") ? await entityHistory(user, "Barang", item.id) : null;
  const manage = can(user, "barang.kelola");
  const stock = await stockSummary(user, item.id);
  const figures = [
    ["Tersedia", stock.available],
    ["Dipinjam", stock.borrowed],
    ["Dipesan", stock.reserved],
    ["Rusak atau kedaluwarsa", stock.unusable],
    ["Total milik yayasan", stock.total],
  ] as const;
  const rows = [
    ["Klasifikasi", `${item.type.kind.category.code} · ${item.type.kind.category.name}`],
    ["Jenis", `${pad(item.type.kind.number)} · ${item.type.kind.name}`],
    ["Tipe", `${pad(item.type.number)} · ${item.type.name}`],
    ["Pencatatan", TRACKING_LABEL[item.tracking]],
    ["Satuan", item.unit],
    ["Merek", item.brand ?? "–"],
    ["Batas stok menipis", item.minStock ? `${item.minStock.toLocaleString("id-ID")} ${item.unit}` : "Tanpa peringatan"],
    ["Tanggal kedaluwarsa", item.tracksExpiry ? "Dicatat" : "Tidak ada"],
    ["Didaftarkan", formatDateTime(item.createdAt)],
  ];
  return (
    <>
      <PageHeader title={item.name} note={<CodeTag>{classCode(item.type)}</CodeTag>}>
        <Link href="/barang" className="btn btn-quiet">Semua barang</Link>
        {item.tracking === "ASET" && stock.total > 0 && can(user, "stok.lihat") && <Link href={`/label?barang=${item.id}`} className="btn btn-quiet">Cetak label</Link>}
        {manage && !item.archivedAt && <Link href={`/barang/${item.id}/ubah`} className="btn btn-primary">Ubah</Link>}
      </PageHeader>
      {item.archivedAt && <p className="mb-4 rounded-lg border border-tag-300 bg-tag-50 px-4 py-3">Barang ini diarsipkan pada {formatDateTime(item.archivedAt)}.</p>}
      <dl className="panel mb-6 flex flex-wrap gap-x-10 gap-y-3 px-5 py-4">
        {figures.map(([k, v], i) => (
          <div key={k}><dt className="text-sm text-ink-600">{k}</dt><dd className={`font-bold tabular-nums ${i ? "text-xl" : "text-xl text-pine-700"}`}>{v.toLocaleString("id-ID")} <span className="text-sm font-medium">{item.unit}</span></dd></div>
        ))}
      </dl>
      {can(user, "stok.lihat") && <StockPanel user={user} itemId={item.id} unit={item.unit} />}
      <div className={`grid items-start gap-6 ${history ? "lg:grid-cols-[3fr_2fr]" : ""}`}>
        <section className="panel p-5 sm:p-6">
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {rows.map(([k, v]) => <div key={k}><dt className="text-sm text-ink-600">{k}</dt><dd className="font-medium break-words">{v}</dd></div>)}
          </dl>
          {item.description && <p className="mt-5 border-t border-line pt-5 break-words whitespace-pre-line">{item.description}</p>}
          {manage && (
            <div className="mt-6 border-t border-line pt-5">
              <ActionForm key={String(!!item.archivedAt)} action={archiveItemAction.bind(null, item.id, !item.archivedAt)} confirm={item.archivedAt ? undefined : `Arsipkan ${item.name}? Riwayatnya tetap tersimpan dan barang bisa dipulihkan.`}>
                <Submit variant={item.archivedAt ? "primary" : "danger"}>{item.archivedAt ? "Pulihkan barang" : "Arsipkan barang"}</Submit>
              </ActionForm>
            </div>
          )}
        </section>
        {history && (
          <section className="panel">
            <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Riwayat perubahan</h2>
            <ActivityList logs={history} />
          </section>
        )}
      </div>
    </>
  );
}
