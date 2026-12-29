import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelOutgoingAction, decideOutgoingAction, handOverAction, returnLoanAction } from "@/app/actions";
import type { OutgoingKind } from "@/generated/prisma/enums";
import { ActionForm, ErrorText, Field, Submit, TextArea } from "@/components/form";
import { Details, PageHeader, Status } from "@/components/ui";
import { ALLOCATION_LABEL, formatDate, formatDateTime, OUTGOING_STATUS, positiveInt } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { outstanding } from "@/services/stock";
import { getOutgoing, handoverOptions, isLate } from "@/services/outgoing";

export async function OutgoingDetail({ kind, rawId }: { kind: OutgoingKind; rawId: string }) {
  const user = await requireUser("stok.lihat");
  const id = positiveInt(rawId);
  const o = id ? await getOutgoing(user, kind, id) : null;
  if (!o) notFound();
  const loan = kind === "PINJAM";
  const manage = can(user, "stok.kelola");
  const unit = o.item.unit;
  const options = manage && o.status === "DISETUJUI" ? await handoverOptions(user, o) : null;
  const lines = o.lots.map((l) => ({ ...l, left: outstanding(l), name: l.lot.unitCode ?? (l.lot.expiresAt ? `Kedaluwarsa ${formatDate(l.lot.expiresAt)}` : o.item.name) }));
  const open = lines.filter((l) => l.left > 0);
  return (
    <>
      <PageHeader title={`${o.quantity.toLocaleString("id-ID")} ${unit} ${o.item.name}`} note={o.number}>
        <Link href={loan ? "/peminjaman" : "/pengeluaran"} className="btn btn-quiet">{loan ? "Semua peminjaman" : "Semua pengeluaran"}</Link>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="panel p-5 sm:p-6">
          <Details rows={[
            ["Status", <Status key="s" value={isLate(o) ? "TERLAMBAT" : o.status} labels={OUTGOING_STATUS} />],
            ["Barang", <Link key="b" href={`/barang/${o.item.id}`} className="text-pine-700 underline underline-offset-4">{o.item.name}</Link>],
            ["Diambil dari", `${o.warehouse.name}, ${ALLOCATION_LABEL[o.allocation]}`],
            [loan ? "Keperluan" : "Tujuan penggunaan", o.purpose],
            [loan ? "Tanggal pinjam" : "Tanggal keluar", formatDate(o.startDate)],
            loan ? ["Batas pengembalian", formatDate(o.dueDate)] : null,
            [loan ? "Peminjam" : "Penerima", o.personName],
            ["Telepon", o.personPhone],
            ["Jabatan", o.personPosition],
            ["Divisi atau instansi", o.institution],
            loan ? ["Hubungan dengan yayasan", o.relation] : null,
            ["Diajukan oleh", `${o.createdBy.name}, ${formatDateTime(o.createdAt)}`],
            o.decidedBy && o.decidedAt ? ["Diputuskan oleh", `${o.decidedBy.name}, ${formatDateTime(o.decidedAt)}`] : null,
            o.decisionNote ? ["Catatan keputusan", o.decisionNote] : null,
            o.handedAt ? ["Diserahkan", formatDateTime(o.handedAt)] : null,
            o.conditionBefore ? ["Kondisi saat diserahkan", o.conditionBefore] : null,
            o.conditionAfter ? ["Kondisi setelah dikembalikan", o.conditionAfter] : null,
            o.returnedAt ? ["Selesai dikembalikan", formatDateTime(o.returnedAt)] : null,
            ["Keterangan", o.note],
          ]} />
          {lines.length > 0 && (
            <ul className="mt-5 space-y-1 border-t border-line pt-5 text-[15px]">
              {lines.map((l) => (
                <li key={l.id}><strong className="font-semibold">{l.name}</strong>: {l.quantity} {unit}
                  {loan && ` (baik ${l.returnedGood}, rusak ${l.returnedDamaged}, hilang ${l.lost}, belum kembali ${l.left})`}</li>
              ))}
            </ul>
          )}
        </section>
        <div className="space-y-6">
          {o.status === "DIAJUKAN" && can(user, "keluar.setujui") && (
            <section className="panel p-5">
              <h2 className="mb-3 text-lg font-bold">Persetujuan pimpinan</h2>
              <ActionForm action={decideOutgoingAction.bind(null, o.id)} className="space-y-4">
                <TextArea label="Catatan (wajib jika ditolak)" name="reason" maxLength={500} />
                <div className="flex flex-wrap gap-2"><Submit name="decision" value="SETUJUI">Setujui</Submit><Submit name="decision" value="TOLAK" variant="danger">Tolak</Submit></div>
              </ActionForm>
            </section>
          )}
          {options && (
            <section className="panel p-5">
              <h2 className="mb-3 text-lg font-bold">Serahkan barang</h2>
              <ActionForm action={handOverAction.bind(null, o.id)} className="space-y-4">
                {options.units && (
                  <fieldset>
                    <legend className="text-sm font-semibold">Pilih {o.quantity} unit</legend>
                    {options.units.map((u) => (
                      <label key={u.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="lotIds" value={u.id} className="size-5 accent-pine-700" />{u.unitCode}{u.label && ` · ${u.label}`}{u.serialNumber && ` · ${u.serialNumber}`}</label>
                    ))}
                    <ErrorText name="lotIds" />
                  </fieldset>
                )}
                {options.plan && (options.plan.length ? (
                  <div className="text-[15px]"><p className="font-semibold">Ambil dari {o.warehouse.name}:</p>
                    <ul className="list-disc pl-5">{options.plan.map((p) => <li key={p.lot.id}>{p.quantity} {unit}{p.lot.expiresAt && `, kedaluwarsa ${formatDate(p.lot.expiresAt)}`}</li>)}</ul></div>
                ) : <p className="text-red-700">Stok layak pakai sudah tidak mencukupi. Batalkan permintaan ini atau tambah stok.</p>)}
                {loan && <Field label="Kondisi saat diserahkan" name="conditionBefore" placeholder="Misalnya baik dan lengkap" maxLength={500} required />}
                <Submit>Catat penyerahan</Submit>
              </ActionForm>
            </section>
          )}
          {manage && o.status === "DIPINJAM" && (
            <section className="panel p-5">
              <h2 className="mb-3 text-lg font-bold">Catat pengembalian</h2>
              <ActionForm key={open.map((l) => `${l.id}-${l.left}`).join()} action={returnLoanAction.bind(null, o.id)} className="space-y-4">
                {open.map((l, i) => (
                  <fieldset key={l.id}>
                    <legend className="mb-2 text-sm">{l.name}, belum kembali <strong>{l.left} {unit}</strong></legend>
                    <input type="hidden" name={`entries.${i}.id`} value={l.id} />
                    <div className="grid grid-cols-3 gap-3">
                      <Field label="Baik" name={`entries.${i}.good`} type="number" inputMode="numeric" min={0} max={l.left} defaultValue={l.left} />
                      <Field label="Rusak" name={`entries.${i}.damaged`} type="number" inputMode="numeric" min={0} max={l.left} defaultValue={0} />
                      <Field label="Hilang" name={`entries.${i}.lost`} type="number" inputMode="numeric" min={0} max={l.left} defaultValue={0} />
                    </div>
                  </fieldset>
                ))}
                <Field label="Kondisi setelah dikembalikan" name="conditionAfter" maxLength={500} required />
                <Submit>Simpan pengembalian</Submit>
              </ActionForm>
            </section>
          )}
          {manage && (o.status === "DIAJUKAN" || o.status === "DISETUJUI") && (
            <ActionForm action={cancelOutgoingAction.bind(null, o.id)} confirm={`Batalkan ${o.number}?`}><Submit variant="danger">Batalkan permintaan</Submit></ActionForm>
          )}
        </div>
      </div>
    </>
  );
}
