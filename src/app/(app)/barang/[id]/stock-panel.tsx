import Link from "next/link";
import { Status } from "@/components/ui";
import { ALLOCATION_LABEL, CONDITION_LABEL, formatDate, formatDateTime, MOVEMENT_LABEL } from "@/lib/format";
import { today } from "@/lib/numbering";
import type { Actor } from "@/lib/permissions";
import { stockDetail } from "@/services/stock";

export async function StockPanel({ user, itemId, unit }: { user: Actor; itemId: number; unit: string }) {
  const { lots, movements, gone } = await stockDetail(user, itemId);
  return (
    <div className="mb-6 grid items-start gap-6 lg:grid-cols-2">
      <section className="panel">
        <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Stok per lokasi</h2>
        {!lots.length && <p className="p-5 text-ink-600">Belum ada stok. Catat barang masuk di menu Penerimaan.</p>}
        <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto">
          {lots.map((l) => (
            <li key={l.id} className="flex justify-between gap-4 px-5 py-3 text-[15px]">
              <div className="min-w-0">
                <p className="font-semibold break-words">{l.unitCode ? <Link href={`/unit/${l.id}`} className="text-pine-700 underline underline-offset-4">{l.unitCode}</Link> : l.warehouse.name}</p>
                <p className="text-sm text-ink-600">
                  {[l.label, l.unitCode && l.warehouse.name, l.serialNumber && `Seri ${l.serialNumber}`, ALLOCATION_LABEL[l.allocation], CONDITION_LABEL[l.condition],
                    l.expiresAt && `${l.expiresAt < today() ? "Kedaluwarsa sejak" : "Kedaluwarsa"} ${formatDate(l.expiresAt)}`].filter(Boolean).join(" · ")}
                </p>
                {l.checkNote && <p className="mt-1 inline-block rounded-md border border-tag-300 bg-tag-50 px-2 py-0.5 text-sm font-semibold">Perlu diperiksa</p>}
                {l.outgoingLots.map((o) => <Link key={o.id} href={`/peminjaman/${o.outgoing.id}`} className="mt-1 mr-2 inline-block"><Status value="DIPINJAM" labels={{ DIPINJAM: `Dipinjam ${o.outgoing.number}` }} /></Link>)}
              </div>
              <span className="font-semibold whitespace-nowrap tabular-nums">{l.onHand.toLocaleString("id-ID")} {unit}</span>
            </li>
          ))}
        </ul>
        {gone.length > 0 && (
          <details className="border-t border-line">
            <summary className="px-5 py-4 font-semibold">{gone.length} unit sudah keluar</summary>
            <ul className="px-5 pb-4 text-[15px]">{gone.map((l) => <li key={l.id} className="py-1"><Link href={`/unit/${l.id}`} className="text-pine-700 underline underline-offset-4">{l.unitCode}</Link>{l.label && ` · ${l.label}`}</li>)}</ul>
          </details>
        )}
      </section>
      <section className="panel">
        <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Riwayat stok</h2>
        {!movements.length && <p className="p-5 text-ink-600">Belum ada barang masuk atau keluar.</p>}
        <ol className="max-h-[32rem] divide-y divide-line overflow-y-auto">
          {movements.map((m) => (
            <li key={m.id} className="flex justify-between gap-4 px-5 py-3 text-[15px]">
              <div className="min-w-0">
                <p className="break-words"><strong className="font-semibold">{MOVEMENT_LABEL[m.type]}</strong> · {m.reason}</p>
                <p className="text-sm text-ink-600">{m.lot.unitCode ?? m.lot.warehouse.name} · {m.user.name} · {formatDateTime(m.createdAt)}</p>
              </div>
              <span className={`font-semibold whitespace-nowrap tabular-nums ${m.quantity > 0 ? "text-pine-700" : ""}`}>{m.quantity > 0 ? "+" : ""}{m.quantity.toLocaleString("id-ID")}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
