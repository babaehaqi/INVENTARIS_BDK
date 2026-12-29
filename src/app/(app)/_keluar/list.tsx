import Link from "next/link";
import type { OutgoingKind } from "@/generated/prisma/enums";
import { PageHeader, Pager, Status, StatusFilter } from "@/components/ui";
import { formatDate, OUTGOING_STATUS, positiveInt } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { isLate, listOutgoing } from "@/services/outgoing";

const { DIPINJAM: _dipinjam, TERLAMBAT: _terlambat, ...ISSUE_STATUS } = OUTGOING_STATUS;

export async function OutgoingList({ kind, params }: { kind: OutgoingKind; params: Record<string, string | string[] | undefined> }) {
  const user = await requireUser("stok.lihat");
  const loan = kind === "PINJAM";
  const base = loan ? "/peminjaman" : "/pengeluaran";
  const labels: Record<string, string> = loan ? OUTGOING_STATUS : ISSUE_STATUS;
  const status = (Object.keys(labels) as (keyof typeof OUTGOING_STATUS)[]).find((s) => s === params.status);
  const { rows, total, page, pages } = await listOutgoing(user, kind, status, positiveInt(params.hal));
  return (
    <>
      <PageHeader title={loan ? "Peminjaman" : "Pengeluaran"} note={`${total} ${loan ? "peminjaman" : "pengeluaran barang"}`}>
        {can(user, "stok.kelola") && <Link href={`${base}/baru`} className="btn btn-primary">{loan ? "Ajukan peminjaman" : "Ajukan pengeluaran"}</Link>}
      </PageHeader>
      <StatusFilter base={base} labels={labels} current={status} />
      <ul className="panel divide-y divide-line">
        {rows.map((o) => (
          <li key={o.id}>
            <Link href={`${base}/${o.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5 hover:bg-canvas">
              <span className="min-w-0"><strong className="font-semibold break-words">{o.quantity.toLocaleString("id-ID")} {o.item.unit} {o.item.name}</strong>
                <span className="block text-sm break-words text-ink-600">{o.number} · {o.personName} · {o.purpose}</span>
                <span className="block text-sm text-ink-600">{formatDate(o.startDate)}{o.dueDate && ` sampai ${formatDate(o.dueDate)}`}</span></span>
              <Status value={isLate(o) ? "TERLAMBAT" : o.status} labels={OUTGOING_STATUS} />
            </Link>
          </li>
        ))}
        {!rows.length && <li className="px-5 py-12 text-center text-ink-600">{status ? "Tidak ada data dengan status ini." : loan ? "Belum ada peminjaman." : "Belum ada pengeluaran."}</li>}
      </ul>
      <Pager page={page} pages={pages} href={(p) => `${base}?${status ? `status=${status}&` : ""}hal=${p}`} />
    </>
  );
}
