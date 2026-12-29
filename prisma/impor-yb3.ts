import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { readXlsx } from "./impor/xlsx";
import { prepare, save, type Unit } from "./impor/yb3";

/**
 * npm run impor:yb3 -- "C:/path/Inventaris YB3.xlsx"            hanya memeriksa dan membuat laporan
 * npm run impor:yb3 -- "C:/path/Inventaris YB3.xlsx" --simpan   memasukkan ke database
 */
const HEADERS = ["Nomor urut", "Nama di Excel", "Nama barang di sistem", "Kode di Excel", "Kode di sistem", "Status", "Yang diperbaiki", "Perlu dipastikan", "Lembar", "Baris"];
const cells = (u: Unit) => [
  u.assetNumber, u.name, u.base, u.excelCode, u.code, u.out ? `Keluar: ${u.out}` : "Aktif", u.fixes.join("; "), u.check.join(" "), u.sheet, u.row,
];
// Tanda kutip di depan mencegah Excel menjalankan isi sel sebagai rumus.
const quote = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
const csv = (rows: (string | number)[][]) => `\uFEFFsep=;\r\n${rows.map((r) => r.map(quote).join(";")).join("\r\n")}\r\n`;

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Tulis lokasi file Excel-nya.");
  const { units, skipped } = prepare(readXlsx(await readFile(file)));
  const review = units.filter((u) => u.check.length || u.fixes.length);
  await mkdir("data/impor", { recursive: true });
  await writeFile("data/impor/semua-barang.csv", csv([HEADERS, ...units.map(cells)]));
  await writeFile("data/impor/perlu-diperiksa.csv", csv([HEADERS, ...review.map(cells), [], ["Baris Excel yang dilewati"], ...skipped.map((s) => [s])]));
  console.log({
    unit: units.length, aktif: units.filter((u) => !u.out).length, keluar: units.filter((u) => u.out).length,
    diperbaiki: units.filter((u) => u.fixes.length).length, perluDipastikan: units.filter((u) => u.check.length).length, dilewati: skipped.length,
  });
  if (process.argv.includes("--simpan")) console.log("Tersimpan:", await save(units, path.basename(file)));
  else console.log("Belum disimpan. Laporan ada di data/impor/.");
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
