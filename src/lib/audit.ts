import type { Tx } from "./db";
import type { Actor } from "./permissions";

export type Changes = Record<string, [unknown, unknown]>;
export type Action = "BUAT" | "UBAH" | "ARSIPKAN" | "PULIHKAN" | "RESET_SANDI" | "GANTI_SANDI" | "MASUK"
  | "SETUJUI" | "TOLAK" | "SERAHKAN" | "KEMBALIKAN" | "BATALKAN" | "TIDAK_DITERIMA";
export type Entity = "Barang" | "Klasifikasi" | "Jenis" | "Tipe" | "Lokasi" | "Unit" | "Pengguna" | "Donasi" | "Penerimaan" | "Pengeluaran" | "Peminjaman";

export function diff(before: Record<string, unknown>, after: Record<string, unknown>): Changes {
  const changes: Changes = {};
  for (const key of Object.keys(after)) {
    const a = before[key] ?? null;
    const b = after[key] ?? null;
    if (a !== b) changes[key] = [a, b];
  }
  return changes;
}

/** Selalu dipanggil di transaksi yang sama dengan perubahannya. */
export async function audit(
  tx: Tx,
  actor: Actor,
  action: Action,
  entity: Entity,
  target: { id: number; label: string },
  changes?: Changes,
) {
  await tx.activityLog.create({
    data: {
      userId: actor.id,
      action,
      entity,
      entityId: target.id,
      summary: target.label.slice(0, 300),
      changes: changes ? JSON.parse(JSON.stringify(changes)) : undefined,
    },
  });
}
