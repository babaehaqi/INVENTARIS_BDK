import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveUnitAction, updateUnitAction } from "@/app/actions";
import { ActionForm, Field, Submit, TextArea } from "@/components/form";
import { Qr } from "@/components/qr";
import { ActivityList, CodeTag, Details, PageHeader } from "@/components/ui";
import { ALLOCATION_LABEL, CONDITION_LABEL, formatDateTime, MOVEMENT_LABEL, positiveInt } from "@/lib/format";
import { classCode } from "@/lib/item-code";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { entityHistory } from "@/services/activity";
import { getUnit } from "@/services/units";

export const metadata: Metadata = { title: "Detail unit" };

export default async function UnitPage({ params }: PageProps<"/unit/[id]">) {
  const user = await requireUser("stok.lihat");
  const id = positiveInt((await params).id);
  const u = id ? await getUnit(user, id) : null;
  if (!u) notFound();
  const history = can(user, "aktivitas.lihat") ? await entityHistory(user, "Unit", u.id) : null;
  const manage = can(user, "barang.kelola");
  const loan = u.outgoingLots[0]?.outgoing;
  const { type } = u.item;
  const link = "text-pine-700 underline underline-offset-4";
  const price = u.price?.toFixed(0);
  return (
    <>
      <PageHeader title={u.label ?? u.item.name} note={<CodeTag>{u.unitCode}</CodeTag>}>
        <Link href={`/barang/${u.item.id}`} className="btn btn-quiet">Semua {u.item.name}</Link>
        {(u.onHand > 0 || loan) && <Link href={`/label?unit=${u.id}`} className="btn btn-primary">Cetak label</Link>}
      </PageHeader>
      {u.checkNote && (
        <section className="mb-6 rounded-xl border border-tag-300 bg-tag-50 p-5">
          <h2 className="font-bold">Perlu diperiksa</h2>
          <p className="mt-1 max-w-prose break-words">{u.checkNote}</p>
          {manage && (
            <ActionForm action={resolveUnitAction.bind(null, u.id)} className="mt-4">
              <div className="flex flex-wrap gap-2">
                <Submit name="decision" value="SESUAI">Data sudah benar</Submit>
                {u.oldCode && <Submit name="decision" value="KODE_LAMA" variant="quiet">Pakai kode lama {u.oldCode}</Submit>}
              </div>
            </ActionForm>
          )}
        </section>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <section className="panel p-5 sm:p-6">
            <Details rows={[
              ["Keberadaan", loan ? <Link key="p" href={`/peminjaman/${loan.id}`} className={link}>Dipinjam, {loan.number}</Link> : u.onHand ? `Ada di ${u.warehouse.name}` : "Sudah keluar"],
              ["Kondisi", CONDITION_LABEL[u.condition]],
              ["Klasifikasi", `${type.kind.category.code} · ${type.kind.category.name}`],
              ["Jenis", type.kind.name],
              ["Tipe", `${classCode(type)} · ${type.name}`],
              ["Peruntukan", ALLOCATION_LABEL[u.allocation]],
              ["Nomor urut", u.assetNumber],
              ["Tahun pembelian", u.receipt.purchaseYear],
              ["Harga", price && `Rp ${Number(price).toLocaleString("id-ID")}`],
              ["Nomor seri", u.serialNumber],
              u.oldCode ? ["Kode sebelumnya", u.oldCode] : null,
              ["Penerimaan", <Link key="r" href={`/penerimaan/${u.receipt.id}`} className={link}>{u.receipt.number}</Link>],
              ["Catatan", u.note],
            ]} />
          </section>
          {manage && (
            <details className="panel">
              <summary className="px-5 py-4 font-semibold">Ubah data unit</summary>
              <ActionForm action={updateUnitAction.bind(null, u.id)} className="space-y-4 border-t border-line p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama khusus (opsional)" name="label" defaultValue={u.label ?? ""} placeholder={u.item.name} maxLength={150} />
                  <Field label="Nomor seri (opsional)" name="serialNumber" defaultValue={u.serialNumber ?? ""} maxLength={100} />
                  <Field label="Harga dalam rupiah (opsional)" name="price" inputMode="numeric" defaultValue={price ?? ""} maxLength={20} />
                </div>
                <TextArea label="Catatan (opsional)" name="note" defaultValue={u.note ?? ""} maxLength={500} />
                <Submit>Simpan perubahan</Submit>
              </ActionForm>
            </details>
          )}
        </div>
        <div className="space-y-6">
          <section className="panel flex items-center gap-4 p-5"><Qr value={u.unitCode!} className="size-32 shrink-0" /><p className="text-[15px] text-ink-600">Pindai kode ini di kolom cari Data barang untuk langsung membuka halaman ini.</p></section>
          <section className="panel">
            <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Riwayat stok</h2>
            <ol className="divide-y divide-line">
              {u.movements.map((m) => (
                <li key={m.id} className="px-5 py-3 text-[15px]"><p className="break-words"><strong className="font-semibold">{MOVEMENT_LABEL[m.type]}</strong> · {m.reason}</p>
                  <p className="text-sm text-ink-600">{m.user.name} · {formatDateTime(m.createdAt)}</p></li>
              ))}
            </ol>
          </section>
          {history && history.length > 0 && <section className="panel"><h2 className="border-b border-line px-5 py-4 text-lg font-bold">Riwayat perubahan</h2><ActivityList logs={history} /></section>}
        </div>
      </div>
    </>
  );
}
