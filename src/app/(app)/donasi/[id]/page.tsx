import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { declineLineAction, verifyDonationAction } from "@/app/actions";
import { ActionForm, Field, Submit, TextArea } from "@/components/form";
import { Attachments, Details, PageHeader, Status } from "@/components/ui";
import { CONDITION_LABEL, DONATION_STATUS, formatDate, formatDateTime, positiveInt } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { canEditDonation, getDonation } from "@/services/donations";

export const metadata: Metadata = { title: "Detail donasi" };

export default async function DonationPage({ params }: PageProps<"/donasi/[id]">) {
  const user = await requireUser("donasi.lihat");
  const id = positiveInt((await params).id);
  const d = id ? await getDonation(user, id) : null;
  if (!d) notFound();
  const receiving = d.status === "DISETUJUI" && can(user, "stok.kelola");
  return (
    <>
      <PageHeader title={d.donorName} note={d.number}>
        <Link href="/donasi" className="btn btn-quiet">Semua donasi</Link>
        {canEditDonation(user, d) && <Link href={`/donasi/${d.id}/ubah`} className="btn btn-primary">{d.status === "DITOLAK" ? "Perbaiki" : "Ubah"}</Link>}
      </PageHeader>
      {d.rejectReason && <p className="mb-4 rounded-lg border border-red-700/40 bg-red-50 px-4 py-3"><strong>Perlu diperbaiki:</strong> {d.rejectReason}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="panel">
          <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Barang</h2>
          <ul className="divide-y divide-line">
            {d.lines.map((l) => (
              <li key={l.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{l.name}</p>
                    <p className="text-sm text-ink-600">{CONDITION_LABEL[l.condition]}{l.expiresAt && ` · Kedaluwarsa ${formatDate(l.expiresAt)}`}</p>
                  </div>
                  <strong className="tabular-nums">{l.quantity.toLocaleString("id-ID")} {l.unit}</strong>
                </div>
                {l.receipt && (
                  <p className="mt-2 text-[15px]">Sudah diterima: {l.receipt.quantity.toLocaleString("id-ID")} {l.unit}{" "}
                    {can(user, "stok.lihat") && <Link href={`/penerimaan/${l.receipt.id}`} className="font-semibold text-pine-700 underline underline-offset-4">{l.receipt.number}</Link>}
                  </p>
                )}
                {l.declinedReason && <p className="mt-2 text-[15px] text-red-700">Tidak diterima: {l.declinedReason}</p>}
                {receiving && !l.receipt && !l.declinedReason && (
                  <div className="mt-3 space-y-2">
                    <Link href={`/penerimaan/baru?baris=${l.id}`} className="btn btn-primary">Catat penerimaan</Link>
                    <details>
                      <summary className="inline-block py-2 text-sm font-semibold text-red-700">Barang tidak diterima</summary>
                      <ActionForm action={declineLineAction.bind(null, l.id)} className="mt-2 space-y-3">
                        <Field label="Alasan" name="reason" maxLength={500} required /><Submit variant="danger">Tandai tidak diterima</Submit>
                      </ActionForm>
                    </details>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-6">
          {d.status === "MENUNGGU" && can(user, "donasi.verifikasi") && (
            <section className="panel p-5">
              <h2 className="mb-3 text-lg font-bold">Verifikasi bendahara</h2>
              <ActionForm action={verifyDonationAction.bind(null, d.id, d.version)} className="space-y-4">
                <TextArea label="Alasan (wajib jika ditolak)" name="reason" maxLength={500} />
                <div className="flex flex-wrap gap-2">
                  <Submit name="decision" value="SETUJUI">Setujui</Submit>
                  <Submit name="decision" value="TOLAK" variant="danger">Tolak</Submit>
                </div>
              </ActionForm>
            </section>
          )}
          <section className="panel p-5">
            <Details rows={[
              ["Status", <Status key="s" value={d.status} labels={DONATION_STATUS} />],
              ["Tanggal diterima", formatDate(d.arrivedAt)],
              ["Telepon donatur", d.donorPhone],
              ["Diinput oleh", d.createdBy.name],
              d.verifiedBy ? ["Diverifikasi oleh", d.verifiedBy.name] : null,
              d.verifiedAt ? ["Waktu verifikasi", formatDateTime(d.verifiedAt)] : null,
              ["Keterangan", d.note],
            ]} />
            <Attachments files={d.attachments} />
          </section>
        </div>
      </div>
    </>
  );
}
