import { db } from "@/lib/db";
import { KLASIFIKASI, LOKASI } from "./klasifikasi";

/** Mengisi klasifikasi dan lokasi jika masih kosong. Data yang sudah ada tidak ditimpa. */
export async function seedMaster() {
  if (!(await db.category.count())) {
    for (const [code, { name, kinds }] of Object.entries(KLASIFIKASI)) {
      await db.category.create({
        data: {
          code,
          name,
          kinds: {
            create: Object.entries(kinds).map(([number, [kind, types]]) => ({
              number: Number(number),
              name: kind,
              types: { create: types.flatMap((type, i) => (type ? [{ number: i + 1, name: type }] : [])) },
            })),
          },
        },
      });
    }
  }
  if (!(await db.warehouse.count())) await db.warehouse.createMany({ data: LOKASI });
}
