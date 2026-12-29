export const pad = (n: number, width = 2) => String(n).padStart(width, "0");

type TypePath = { number: number; kind: { number: number; category: { code: string } } };

/** Awalan kode menurut klasifikasi, jenis, dan tipe. Contoh: D-06.06. */
export const classCode = (type: TypePath) => `${type.kind.category.code}-${pad(type.kind.number)}.${pad(type.number)}`;

/** Kode resmi satu unit: klasifikasi-jenis.tipe.lokasi.nomor urut.tahun. Contoh: D-06.06.01.0019.21. */
export const unitCode = (u: { type: TypePath; location: string; assetNumber: number; year: number }) =>
  `${classCode(u.type)}.${u.location}.${pad(u.assetNumber, 4)}.${pad(u.year % 100)}`;

/** Nomor urut aset berlaku untuk semua klasifikasi dan lokasi. */
export const ASSET_SEQUENCE = "URUT";
