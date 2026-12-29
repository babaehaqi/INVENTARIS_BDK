import type { Metadata } from "next";
import { PrintButton } from "@/components/print-button";
import { Qr } from "@/components/qr";
import { PageHeader } from "@/components/ui";
import { positiveInt } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { LABEL_LIMIT, unitsForLabels } from "@/services/units";

export const metadata: Metadata = { title: "Cetak label" };

export default async function LabelsPage({ searchParams }: PageProps<"/label">) {
  const user = await requireUser("stok.lihat");
  const params = await searchParams;
  const units = await unitsForLabels(user, { itemId: positiveInt(params.barang), kindId: positiveInt(params.jenis), unitId: positiveInt(params.unit) });
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Cetak label" note={units.length ? `${units.length} label, tiga kolom di kertas A4.${units.length === LABEL_LIMIT ? ` Dibatasi ${LABEL_LIMIT} label sekali cetak.` : ""}` : "Tidak ada unit yang bisa dicetak labelnya."}>
          {units.length > 0 && <PrintButton />}
        </PageHeader>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-[2mm]">
        {units.map((u) => (
          <li key={u.id} className="flex break-inside-avoid items-center gap-2 rounded-md border border-ink-900 bg-white p-2 text-black print:h-[25mm] print:p-[1.5mm]">
            <Qr value={u.unitCode!} className="size-20 shrink-0 print:size-[21mm]" />
            <div className="min-w-0 text-xs leading-tight">
              <p className="font-bold break-words">{u.unitCode}</p>
              <p className="mt-1 line-clamp-2 break-words">{u.label ?? u.item.name}</p>
              <p className="mt-1">Milik yayasan</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
