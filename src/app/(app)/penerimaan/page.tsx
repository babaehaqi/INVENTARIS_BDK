import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Pager } from "@/components/ui";
import { formatDate, positiveInt, SOURCE_LABEL } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listReceipts } from "@/services/receipts";

export const metadata: Metadata = { title: "Penerimaan" };

export default async function ReceiptsPage({ searchParams }: PageProps<"/penerimaan">) {
  const user = await requireUser("stok.lihat");
  const { rows, total, page, pages } = await listReceipts(user, positiveInt((await searchParams).hal));
  return (
    <>
      <PageHeader title="Penerimaan" note={`${total} penerimaan barang`}>
        {can(user, "stok.kelola") && <Link href="/penerimaan/baru" className="btn btn-primary">Catat barang masuk</Link>}
      </PageHeader>
      <ul className="panel divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/penerimaan/${r.id}`} className="flex justify-between gap-4 px-5 py-3.5 hover:bg-canvas">
              <span className="min-w-0"><strong className="font-semibold break-words">{r.item.name}</strong>
                <span className="block text-sm text-ink-600">{r.number} · {formatDate(r.receivedAt)} · {SOURCE_LABEL[r.source]}{r.sourceName && ` dari ${r.sourceName}`} · {r.warehouse.name}</span></span>
              <span className="font-semibold whitespace-nowrap text-pine-700 tabular-nums">+{r.quantity.toLocaleString("id-ID")} {r.item.unit}</span>
            </Link>
          </li>
        ))}
        {!rows.length && <li className="px-5 py-12 text-center text-ink-600">Belum ada barang masuk.</li>}
      </ul>
      <Pager page={page} pages={pages} href={(p) => `/penerimaan?hal=${p}`} />
    </>
  );
}
