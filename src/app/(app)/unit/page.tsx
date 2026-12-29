import type { Metadata } from "next";
import Link from "next/link";
import { CodeTag, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { unitsToCheck } from "@/services/units";

export const metadata: Metadata = { title: "Unit perlu diperiksa" };

export default async function UnitsToCheckPage() {
  const user = await requireUser("stok.lihat");
  const units = await unitsToCheck(user);
  return (
    <>
      <PageHeader title="Unit perlu diperiksa" note={units.length ? `${units.length} unit. Buka satu per satu, cocokkan dengan barangnya, lalu tandai selesai.` : "Semua unit sudah diperiksa."} />
      {units.length > 0 && (
        <ul className="panel divide-y divide-line">
          {units.map((u) => (
            <li key={u.id}>
              <Link href={`/unit/${u.id}`} className="block px-5 py-4 hover:bg-canvas">
                <span className="flex flex-wrap items-center gap-3"><strong className="font-semibold">{u.label ?? u.item.name}</strong><CodeTag>{u.unitCode}</CodeTag></span>
                <span className="mt-1 block max-w-prose text-[15px] text-ink-600">{u.checkNote}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
