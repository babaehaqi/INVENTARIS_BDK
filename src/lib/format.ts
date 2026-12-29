const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
export const formatDateTime = (d: Date) => `${dateTime.format(d)} WIB`;

const dateOnly = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
/** Untuk kolom DATE, yang tersimpan sebagai tengah malam UTC. */
export const formatDate = (d: Date | null) => (d ? dateOnly.format(d) : "–");
export const isoDate = (d: Date | null) => d?.toISOString().slice(0, 10) ?? "";

export const ALLOCATION_LABEL = { UMUM: "Operasional", DONASI: "Donasi", EVENT: "Kebutuhan event" } as const;
export const CONDITION_LABEL = { BAIK: "Baik", RUSAK: "Rusak" } as const;
export const SOURCE_LABEL = { DONASI: "Donasi", PEMBELIAN: "Pembelian", SALDO_AWAL: "Stok awal", LAINNYA: "Lainnya" } as const;
export const DONATION_STATUS = { MENUNGGU: "Menunggu verifikasi", DISETUJUI: "Siap diterima", DITOLAK: "Perlu diperbaiki", SELESAI: "Selesai" } as const;
export const OUTGOING_STATUS = {
  DIAJUKAN: "Diajukan", DISETUJUI: "Disetujui", DITOLAK: "Ditolak", DIBATALKAN: "Dibatalkan", DIPINJAM: "Dipinjam", SELESAI: "Selesai", TERLAMBAT: "Terlambat",
} as const;

export const TRACKING_LABEL = { ASET: "Aset (per unit)", HABIS_PAKAI: "Habis pakai (per jumlah)" } as const;

export const positiveInt = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : undefined;
};

export const MOVEMENT_LABEL = { MASUK: "Masuk", KELUAR: "Keluar", PINJAM: "Dipinjam", KEMBALI: "Kembali", HILANG: "Hilang" } as const;
