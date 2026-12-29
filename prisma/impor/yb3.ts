import type { Allocation } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { ASSET_SEQUENCE, pad } from "@/lib/item-code";
import { today } from "@/lib/numbering";
import { KLASIFIKASI } from "../klasifikasi";
import type { Sheet } from "./xlsx";

export type Unit = {
  sheet: string;
  row: number;
  name: string;
  base: string;
  code: string;
  excelCode: string;
  category: string;
  kind: number;
  type: number;
  location: string;
  assetNumber: number;
  year: number;
  /** Alasan keluar; null berarti masih dimiliki. */
  out: string | null;
  /** Perbaikan yang sudah dilakukan. */
  fixes: string[];
  /** Hal yang perlu dipastikan petugas. */
  check: string[];
  note: string | null;
};

type Correction = { kind: number; type: number; why: string };
const wrong = (keys: string, kind: number, type: number, name: string): [string, Correction][] =>
  keys.split(" ").map((key) => [key, { kind, type, why: `menurut PDF, ${name} bernomor ${pad(kind)}.${pad(type)}` }]);

/** Baris yang nomor jenis atau tipenya tidak sesuai nama barang dan daftar resmi. Kunci: klasifikasi + nomor urut. */
const CORRECTIONS: Record<string, Correction> = Object.fromEntries([
  ...wrong("D345 D346", 1, 7, "Kabel Roll"),
  ...wrong("D161", 1, 9, "Dispenser"),
  ...wrong("D156 D157 D158 D159 D160", 1, 10, "Remote AC"),
  ...wrong("D352", 1, 12, "Antena TV"),
  ...wrong("D224", 2, 7, "Meja Custom"),
  ...wrong("D617", 3, 6, "Printer"),
  ...wrong("D380", 3, 7, "Hard Disk Eksternal"),
  ...wrong("D57", 4, 4, "Tape Cutter"),
  ...wrong("D399 D400", 4, 5, "Box Alat Tulis"),
  ...wrong("D381", 4, 6, "Nomerator"),
  ...wrong("D383", 4, 7, "Stempel Plastik"),
  ...wrong("D325", 6, 15, "Tikar Kayu"),
  ...wrong("D406 D407", 6, 24, "Toples Kecil"),
  ...wrong("D404 D405", 6, 25, "Toples Besar"),
  ...wrong("D283", 8, 2, "Rak Sampah"),
  ...wrong("D284 D285 D286", 8, 3, "Sarung Tangan"),
  ...wrong("D287 D288 D289", 8, 4, "Celemek"),
  ...wrong("D69 D70 D71 D72", 10, 6, "Guling"),
  ...wrong("E990", 3, 1, "Laptop"),
  ...wrong("E30", 4, 3, "Mic on Camera"),
  ...wrong("E29", 4, 5, "Tripod Weifeng"),
  ...wrong("E387", 4, 11, "Lensa Kamera"),
  ["D982", { kind: 7, type: 35, why: "nomor tipe 34 dipakai tiga barang berbeda" }],
  ["D983", { kind: 7, type: 36, why: "nomor tipe 34 dipakai tiga barang berbeda" }],
]);
const QUESTIONS: Record<string, string> = {
  E114: "Mungkin sudah menjadi milik pribadi. Pastikan apakah masih milik yayasan.",
  E115: "Mungkin sudah menjadi milik pribadi. Pastikan apakah masih milik yayasan.",
  E384: "Mungkin sudah menjadi milik pribadi. Pastikan apakah masih milik yayasan.",
  D441: "Tongkat kaki tercatat sebagai AC di Excel. Pastikan jenis barangnya.",
  C450: "Namanya Sepeda, tetapi tipenya Motor. Pastikan jenis kendaraannya.",
};

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const digits = (s: string) => (s.match(/\d+/g) ?? []).map(Number).join(".");
const number = (value: string | undefined, where: string) => {
  let v = (value ?? "").replace(/^'/, "").trim();
  // Excel mengubah "06" menjadi 0.06 di satu baris.
  if (/^0\.0\d$/.test(v)) v = v.slice(3);
  if (!/^\d+(\.0+)?$/.test(v)) throw new Error(`${where}: "${value ?? ""}" bukan angka.`);
  return Math.trunc(Number(v));
};
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Kasur Busa 3" menjadi "Kasur Busa"; nomor model seperti "Pixma 387" dan "X-240" dibiarkan. */
const baseName = (name: string) => capital(name.replace(/\s+/g, " ").replace(/\s+[A-C]?\d{1,2}$/, "").trim());

function parseRow(sheet: string, row: number, c: (string | undefined)[]): Unit | null {
  const [, name, category = "", kind, type, location, asset, year, excelCode = ""] = c;
  if (!name || !category) return null;
  const at = `${sheet} baris ${row}`;
  const u = { kind: number(kind, at), type: number(type, at), assetNumber: number(asset, at), year: 2000 + number(year, at) };
  const key = `${category}${u.assetNumber}`;
  const fixes: string[] = [];
  const check: string[] = [];
  const fix = CORRECTIONS[key];
  if (fix) {
    Object.assign(u, { kind: fix.kind, type: fix.type });
    fixes.push(`Jenis/tipe disesuaikan: ${fix.why}`);
  }
  const place = pad(number(location, at));
  const code = `${category}-${pad(u.kind)}.${pad(u.type)}.${place}.${pad(u.assetNumber, 4)}.${pad(u.year % 100)}`;
  if (!KLASIFIKASI[category]?.kinds[u.kind]?.[1][u.type - 1]) throw new Error(`${at}: tipe untuk ${code} belum ada di klasifikasi.ts.`);
  if (excelCode !== code) {
    if (excelCode.charAt(0) === category && digits(excelCode) === digits(code)) fixes.push("Penulisan kode dirapikan");
    else {
      fixes.push(fix ? "Kode diganti" : "Kode dibuat ulang dari isi kolom");
      check.push(`Kode di Excel ${excelCode}, ${fix ? `diganti menjadi ${code} karena ${fix.why}` : `sedangkan isi kolomnya menghasilkan ${code}`}. Cocokkan dengan label di barang.`);
    }
  }
  if (QUESTIONS[key]) check.push(QUESTIONS[key]);
  return { sheet, row, name: capital(name.replace(/\s+/g, " ")), base: baseName(name), code, excelCode, category, location: place, ...u, out: null, fixes, check, note: null };
}

/** Mengubah isi Excel menjadi daftar unit yang siap disimpan. Tidak menyentuh database. */
export function prepare(sheets: Sheet[]) {
  const units = new Map<string, Unit>();
  const skipped: string[] = [];
  const read = (sheet: Sheet, cols: string) =>
    sheet.rows.flatMap(({ row, cells }) => {
      const c = [...cols].map((k) => cells[k]);
      return /^klasifikasi/i.test(c[2] ?? "") ? [] : [{ row, c }];
    });
  const isRecap = (s: Sheet) => /rekap/i.test(s.name);

  for (const sheet of sheets.filter((s) => !isRecap(s))) {
    for (const { row, c } of read(sheet, "CDEFGHIJKL")) {
      const unit = parseRow(sheet.name, row, c);
      if (!unit) {
        if (c[1]) skipped.push(`${sheet.name} baris ${row}: catatan "${c[1]}"`);
        continue;
      }
      const same = units.get(unit.code);
      if (same) {
        if (squash(same.name) !== squash(unit.name)) throw new Error(`${sheet.name} baris ${row}: kode ${unit.code} dipakai dua barang berbeda.`);
        skipped.push(`${sheet.name} baris ${row}: ${unit.name} (${unit.code}) sudah tercatat di baris ${same.row}`);
        continue;
      }
      if (c[9] && /\d/.test(c[9])) unit.note = `Harga di Excel: ${c[9]}`;
      units.set(unit.code, unit);
    }
  }

  const byNumber = new Map<string, Unit>();
  for (const u of units.values()) byNumber.set(`${u.category}${u.assetNumber}`, u);
  for (const sheet of sheets.filter(isRecap)) {
    for (const { row, c } of read(sheet, "BCDEFGHIJK")) {
      const entry = parseRow(sheet.name, row, c);
      if (!entry) continue;
      const key = `${entry.category}${entry.assetNumber}`;
      const reason = c[9] || "alasan tidak dicatat di Excel";
      let unit = byNumber.get(key);
      if (!unit) {
        byNumber.set(key, entry);
        units.set(entry.code, entry);
        unit = entry;
      } else if (unit.out) {
        skipped.push(`${sheet.name} baris ${row}: ${entry.name} (${entry.code}) tertulis lebih dari sekali`);
        continue;
      } else if (squash(unit.name) !== squash(entry.name)) {
        unit.check.push(`Di rekap keluar namanya "${entry.name}". Pastikan barang yang keluar memang ini.`);
      }
      unit.out = reason;
    }
  }

  const all = [...units.values()].sort((a, b) => a.assetNumber - b.assetNumber || a.code.localeCompare(b.code));
  const count = new Map<number, number>();
  for (const u of all) count.set(u.assetNumber, (count.get(u.assetNumber) ?? 0) + 1);
  for (const u of all) if (count.get(u.assetNumber)! > 1) u.fixes.push("Nomor urut dipakai dua barang; dibiarkan sesuai keputusan");
  return { units: all, skipped };
}

const groupBy = <T>(rows: T[], key: (row: T) => string) => {
  const map = new Map<string, T[]>();
  for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row]);
  return map;
};
const itemKey = (u: Unit) => `${u.category}.${u.kind}.${u.type}.${squash(u.base)}`;

/** Menyimpan semua unit dalam satu transaksi: berhasil seluruhnya atau tidak sama sekali. */
export async function save(units: Unit[], fileName: string) {
  const actor = await db.user.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { id: "asc" } });
  if (!actor) throw new Error("Buat akun admin terlebih dahulu (npm run db:seed).");
  return db.$transaction(
    async (tx) => {
      if (await tx.stockLot.count()) throw new Error("Sudah ada stok di database. Impor awal hanya untuk database yang belum berisi barang.");
      const types = await tx.itemType.findMany({ include: { kind: { include: { category: true } } } });
      const typeId = new Map(types.map((t) => [`${t.kind.category.code}.${t.kind.number}.${t.number}`, t.id]));
      const places = new Map((await tx.warehouse.findMany()).map((w) => [w.code, w.id]));

      let receipts = 0;
      const items = groupBy(units, itemKey);
      for (const group of items.values()) {
        const first = group[0];
        const type = typeId.get(`${first.category}.${first.kind}.${first.type}`);
        if (!type) throw new Error(`Tipe untuk ${first.code} tidak ada di database.`);
        const item = await tx.item.create({ data: { name: first.base, typeId: type, tracking: "ASET", unit: "unit" } });
        for (const part of groupBy(group, (u) => `${u.location}.${u.year}`).values()) {
          const warehouseId = places.get(part[0].location);
          if (!warehouseId) throw new Error(`Lokasi ${part[0].location} tidak ada di database.`);
          const allocation: Allocation = first.category === "D" && first.kind === 5 ? "EVENT" : "UMUM";
          const common = { itemId: item.id, warehouseId, allocation, condition: "BAIK" } as const;
          const receipt = await tx.receipt.create({
            data: {
              ...common, number: `SA-${pad(++receipts, 4)}`, source: "SALDO_AWAL", sourceName: fileName, quantity: part.length,
              purchaseYear: part[0].year, receivedAt: today(), note: "Tanggal penerimaan adalah tanggal impor data.", createdById: actor.id,
            },
          });
          await tx.stockLot.createMany({
            data: part.map((u) => ({
              ...common, receiptId: receipt.id, onHand: u.out ? 0 : 1, unitCode: u.code, assetNumber: u.assetNumber,
              label: u.name === first.base ? null : u.name, note: u.note, oldCode: u.excelCode && u.excelCode !== u.code ? u.excelCode : null,
              checkNote: u.check.join(" ").slice(0, 500) || null,
            })),
          });
        }
      }

      const lots = await tx.stockLot.findMany({ select: { id: true, itemId: true, unitCode: true } });
      const out = new Map(units.map((u) => [u.code, u.out]));
      const entry = { userId: actor.id };
      await tx.stockMovement.createMany({
        data: lots.map((l) => ({ ...entry, type: "MASUK" as const, itemId: l.itemId, lotId: l.id, quantity: 1, balance: 1, reason: `Stok awal dari ${fileName}` })),
      });
      await tx.stockMovement.createMany({
        data: lots.flatMap((l) => {
          const reason = out.get(l.unitCode!);
          return reason ? [{ ...entry, type: "KELUAR" as const, itemId: l.itemId, lotId: l.id, quantity: -1, balance: 0, reason: `Rekap Inventaris Keluar: ${reason}`.slice(0, 300) }] : [];
        }),
      });
      const last = Math.max(...units.map((u) => u.assetNumber));
      await tx.itemSequence.upsert({ where: { prefix: ASSET_SEQUENCE }, create: { prefix: ASSET_SEQUENCE, last }, update: { last } });
      await tx.activityLog.create({ data: { userId: actor.id, action: "BUAT", entity: "Penerimaan", summary: `${units.length} unit dari ${fileName}` } });
      return { items: items.size, units: lots.length, receipts };
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
}
