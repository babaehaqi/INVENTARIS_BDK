import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { todayIso } from "@/lib/numbering";
import type { Actor } from "@/lib/permissions";
import { listItems } from "@/services/items";
import { saveWarehouse } from "@/services/master";
import { createReceipt } from "@/services/receipts";
import { stockDetail, stockSummary } from "@/services/stock";
import { findUnitByCode, resolveUnit, unitsForLabels, updateUnit } from "@/services/units";
import { KLASIFIKASI } from "../prisma/klasifikasi";
import { prepare, save } from "../prisma/impor/yb3";
import type { Sheet } from "../prisma/impor/xlsx";
import { seedMaster } from "../prisma/master-data";
import { reset } from "./helper";

let a: Record<Role, Actor>;
const sheet = (name: string, cols: string, rows: string[][]): Sheet => ({
  name, rows: rows.map((r, i) => ({ row: i + 5, cells: Object.fromEntries(r.flatMap((v, j) => (v ? [[cols[j], v]] : []))) })),
});
const kantor = (...rows: string[][]) => sheet("Aset Kantor", "CDEFGHIJK", rows);
const keluar = (...rows: string[][]) => sheet("Rekap Inventaris Keluar", "BCDEFGHIJK", rows);
const kasur = (n: string, urut: string, over: { type?: string; code?: string; year?: string } = {}) =>
  [n, `Kasur Busa ${n}`, "D", "06", over.type ?? "06", "01", urut, over.year ?? "21", over.code ?? `D-06.06.01.${urut.padStart(4, "0")}.21`];
const SAMPLE = [
  kantor(
    ["No", "Barang", "Klasifikasi", "Jenis", "Tipe", "Lokasi", "Nomor Urut", "Tahun", "Kode"],
    kasur("1", "19", { code: "D-06.06.01.0019.20" }),
    kasur("2", "20", { type: "'06" }),
    kasur("3", "21", { type: "0.06", code: "D.-06.06.01.0021.21" }),
    ["4", "Printer", "D", "03", "06", "02", "22", "24", "D-03.06.02.0022.24"],
    ["", "catatan bebas"],
    kasur("2", "20"),
  ),
  keluar([...kasur("3", "21"), "Untuk Pengurus"], [...kasur("9", "30"), "Rusak"], [...kasur("9", "30"), "Rusak"]),
];

beforeEach(async () => {
  a = await reset();
  await seedMaster();
});
afterAll(() => db.$disconnect());

describe("membaca data Excel", () => {
  it("menyusun kode dari kolom, menandai yang berbeda, dan melewati baris ganda", () => {
    const { units, skipped } = prepare(SAMPLE);
    expect(units.map((u) => [u.code, u.base, u.out, u.check.length])).toEqual([
      ["D-06.06.01.0019.21", "Kasur Busa", null, 1],
      ["D-06.06.01.0020.21", "Kasur Busa", null, 0],
      ["D-06.06.01.0021.21", "Kasur Busa", "Untuk Pengurus", 0],
      ["D-03.06.02.0022.24", "Printer", null, 0],
      ["D-06.06.01.0030.21", "Kasur Busa", "Rusak", 0],
    ]);
    expect(skipped).toHaveLength(3);
  });

  it("berhenti jika satu kode dipakai dua barang atau tipenya tidak dikenal", () => {
    const other = kasur("1", "19");
    other[1] = "Lemari";
    expect(() => prepare([kantor(kasur("1", "19"), other)])).toThrow("dua barang berbeda");
    expect(() => prepare([kantor(kasur("1", "19", { type: "77" }))])).toThrow("belum ada");
    expect(() => prepare([kantor(kasur("1", "abc"))])).toThrow("bukan angka");
  });

  it("memindahkan tipe yang bertentangan dengan PDF dan menyimpan alasannya", () => {
    const row = ["1", "Dispenser", "D", "01", "07", "01", "161", "22", "D-01.07.01.0161.22"];
    const [u] = prepare([kantor(row)]).units;
    expect(u).toMatchObject({ code: "D-01.09.01.0161.22", excelCode: "D-01.07.01.0161.22" });
    expect(u.check[0]).toContain("Dispenser bernomor 01.09");
  });

  it("daftar tipe tidak memiliki nama kembar di jenis yang sama", () => {
    for (const { kinds } of Object.values(KLASIFIKASI)) {
      for (const [name, types] of Object.values(kinds)) {
        const names = types.filter(Boolean);
        expect(new Set(names).size, name).toBe(names.length);
      }
    }
  });
});

describe("data awal di database", () => {
  beforeEach(() => save(prepare(SAMPLE).units, "contoh.xlsx"));
  const kasurBusa = () => db.item.findFirstOrThrow({ where: { name: "Kasur Busa" } });
  const unit = (assetNumber: number) => db.stockLot.findFirstOrThrow({ where: { assetNumber } });
  const receipt = async (over = {}) => ({
    itemId: String((await kasurBusa()).id), warehouseId: String((await db.warehouse.findFirstOrThrow({ where: { code: "02" } })).id), quantity: "2",
    allocation: "UMUM", condition: "BAIK", receivedAt: todayIso(), source: "PEMBELIAN", ...over,
  });

  it("menghitung barang yang sudah keluar sebagai riwayat, bukan stok", async () => {
    const { id } = await kasurBusa();
    expect((await stockSummary(a.ADMIN, id)).total).toBe(2);
    const detail = await stockDetail(a.ADMIN, id);
    expect(detail.gone.map((g) => g.unitCode)).toEqual(["D-06.06.01.0021.21", "D-06.06.01.0030.21"]);
    expect(await unitsForLabels(a.ADMIN, { itemId: id })).toHaveLength(2);
    for (const lot of await db.stockLot.findMany({ include: { movements: true } })) {
      expect(lot.movements.reduce((n, m) => n + m.quantity, 0)).toBe(lot.onHand);
    }
  });

  it("menolak impor kedua", async () => {
    await expect(save(prepare(SAMPLE).units, "contoh.xlsx")).rejects.toThrow("Sudah ada stok");
    expect(await db.stockLot.count()).toBe(5);
  });

  it("melanjutkan nomor urut dan memakai lokasi serta tahun pembelian, juga saat bersamaan", async () => {
    await Promise.all([createReceipt(a.INVENTARIS, await receipt({ purchaseYear: "2019", price: "1.250.000" })), createReceipt(a.INVENTARIS, await receipt({ purchaseYear: "2025" }))]);
    const made = await db.stockLot.findMany({ where: { assetNumber: { gt: 30 } }, orderBy: { assetNumber: "asc" } });
    expect(made.map((l) => l.assetNumber)).toEqual([31, 32, 33, 34]);
    expect(made.filter((l) => /^D-06\.06\.02\.003\d\.19$/.test(l.unitCode!) && Number(l.price) === 1_250_000)).toHaveLength(2);
    expect(made.filter((l) => /^D-06\.06\.02\.003\d\.25$/.test(l.unitCode!))).toHaveLength(2);
    await expect(createReceipt(a.INVENTARIS, await receipt({ purchaseYear: "19" }))).rejects.toMatchObject({ fields: { purchaseYear: expect.any(String) } });
  });

  it("menemukan unit lewat kode baru maupun kode lama", async () => {
    const { id } = await unit(19);
    expect(await findUnitByCode(a.ADMIN, "D-06.06.01.0019.21")).toBe(id);
    expect(await findUnitByCode(a.ADMIN, " D-06.06.01.0019.20 ")).toBe(id);
    expect(await findUnitByCode(a.ADMIN, "D-06.06")).toBeNull();
    expect((await listItems(a.RELAWAN, { q: "0019.20" })).total).toBe(1);
    await expect(findUnitByCode(a.RELAWAN, "D-06.06.01.0019.21")).rejects.toThrow("hak");
  });

  it("memulihkan kode lama saat label di barang memang begitu", async () => {
    const { id } = await unit(19);
    await expect(resolveUnit(a.BENDAHARA, id, { decision: "KODE_LAMA" })).rejects.toThrow("hak");
    await resolveUnit(a.INVENTARIS, id, { decision: "KODE_LAMA" });
    expect(await unit(19)).toMatchObject({ unitCode: "D-06.06.01.0019.20", oldCode: "D-06.06.01.0019.21", checkNote: null });
    await expect(resolveUnit(a.INVENTARIS, id, { decision: "SESUAI" })).rejects.toThrow("tidak sedang");
  });

  it("menolak kode lama yang sudah dipakai unit lain", async () => {
    const { id } = await unit(19);
    await db.stockLot.update({ where: { id }, data: { oldCode: "D-06.06.01.0020.21" } });
    await expect(resolveUnit(a.INVENTARIS, id, { decision: "KODE_LAMA" })).rejects.toThrow("dipakai unit lain");
    expect((await unit(19)).checkNote).not.toBeNull();
  });

  it("mencatat perubahan data unit dan mengunci kode lokasi yang terpakai", async () => {
    const { id } = await unit(20);
    await updateUnit(a.INVENTARIS, id, { label: "Kasur lantai 2", serialNumber: "", price: "Rp5", note: "" }).then(() => expect.fail(), (e) => expect(e.fields.price).toBeTruthy());
    await updateUnit(a.INVENTARIS, id, { label: "Kasur lantai 2", serialNumber: "", price: "500.000", note: "" });
    expect(await db.activityLog.findFirst({ where: { entity: "Unit", entityId: id } })).toMatchObject({ changes: { price: [null, "500000"] } });
    const place = await db.warehouse.findFirstOrThrow({ where: { code: "01" } });
    await expect(saveWarehouse(a.INVENTARIS, place.id, { code: "7", name: "Pusat" })).rejects.toThrow("tidak bisa diubah");
    await saveWarehouse(a.INVENTARIS, place.id, { code: "1", name: "Kantor Pusat" });
    expect((await db.warehouse.findUniqueOrThrow({ where: { id: place.id } }))).toMatchObject({ code: "01", name: "Kantor Pusat" });
  });
});
