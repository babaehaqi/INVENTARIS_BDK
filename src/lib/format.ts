const dateTime = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
export const formatDateTime = (d: Date) => `${dateTime.format(d)} WIB`;

export const TRACKING_LABEL = { ASET: "Aset (per unit)", HABIS_PAKAI: "Habis pakai (per jumlah)" } as const;

export const positiveInt = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : undefined;
};
