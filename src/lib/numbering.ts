import type { Tx } from "./db";

/** Kenaikan atomik: dua petugas yang menyimpan bersamaan tetap mendapat nomor berbeda. */
export async function nextNumber(tx: Tx, prefix: string) {
  await tx.$executeRaw`INSERT INTO ItemSequence (prefix, last) VALUES (${prefix}, 1) ON DUPLICATE KEY UPDATE last = last + 1`;
  return (await tx.itemSequence.findUniqueOrThrow({ where: { prefix } })).last;
}

/** Nomor dokumen per tahun, misalnya DN-2026-0001. */
export async function documentNumber(tx: Tx, kind: "DN" | "PN" | "KL" | "PJ") {
  const prefix = `${kind}-${todayIso().slice(0, 4)}`;
  return `${prefix}-${String(await nextNumber(tx, prefix)).padStart(4, "0")}`;
}

/** Tanggal hari ini di Jakarta, format YYYY-MM-DD. */
export function todayIso(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}

/** Tanggal hari ini sebagai nilai kolom DATE (tengah malam UTC). */
export const today = () => new Date(`${todayIso()}T00:00:00Z`);
