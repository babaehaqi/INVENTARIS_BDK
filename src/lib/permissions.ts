import type { Role } from "@/generated/prisma/enums";
import { AppError } from "./errors";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  PIMPINAN: "Pimpinan",
  INVENTARIS: "Divisi Inventaris",
  SEKRETARIAT: "Sekretariat",
  BENDAHARA: "Bendahara",
  RELAWAN: "Relawan",
  KANTOR_CABANG: "Kantor Cabang",
};

const EVERYONE = Object.keys(ROLE_LABEL) as Role[];

/** Satu-satunya sumber aturan hak akses. */
const RULES = {
  "barang.lihat": EVERYONE,
  "barang.kelola": ["INVENTARIS", "SEKRETARIAT"],
  "master.lihat": ["ADMIN", "PIMPINAN", "INVENTARIS", "SEKRETARIAT", "BENDAHARA"],
  "master.kelola": ["INVENTARIS", "SEKRETARIAT"],
  "donasi.input": ["RELAWAN", "INVENTARIS", "SEKRETARIAT"],
  "donasi.lihat": ["ADMIN", "PIMPINAN", "INVENTARIS", "SEKRETARIAT", "BENDAHARA", "RELAWAN"],
  "donasi.lihatSemua": ["ADMIN", "PIMPINAN", "INVENTARIS", "SEKRETARIAT", "BENDAHARA"],
  "donasi.verifikasi": ["BENDAHARA"],
  "stok.lihat": ["ADMIN", "PIMPINAN", "INVENTARIS", "SEKRETARIAT", "BENDAHARA"],
  "stok.kelola": ["INVENTARIS", "SEKRETARIAT"],
  "keluar.setujui": ["PIMPINAN"],
  "pengguna.kelola": ["ADMIN"],
  "aktivitas.lihat": ["ADMIN", "PIMPINAN", "INVENTARIS", "SEKRETARIAT"],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof RULES;
export type Actor = { id: number; name: string; role: Role };

export function can(actor: { role: Role }, permission: Permission) {
  return (RULES[permission] as Role[]).includes(actor.role);
}

export function assertCan(actor: { role: Role }, permission: Permission) {
  if (!can(actor, permission)) throw new AppError("Anda tidak memiliki hak untuk tindakan ini.");
}
