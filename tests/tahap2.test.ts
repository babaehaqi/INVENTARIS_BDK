import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { todayIso } from "@/lib/numbering";
import type { Actor } from "@/lib/permissions";
import { createDonation, declineLine, getDonation, listDonations, updateDonation, verifyDonation } from "@/services/donations";
import { openAttachment } from "@/services/files";
import { setItemArchived, updateItem } from "@/services/items";
import { setWarehouseArchived } from "@/services/master";
import { cancelOutgoing, createOutgoing, decideOutgoing, handOver, listOutgoing, returnLoan } from "@/services/outgoing";
import { createReceipt } from "@/services/receipts";
import { stockDetail, stockSummary } from "@/services/stock";
import { reset } from "./helper";

let a: Record<Role, Actor>;
let rice: number;
let laptop: number;
let g1: number;
let uploads: string;
const day = (n: number) => todayIso(new Date(Date.now() + n * 86_400_000));

beforeAll(async () => {
  uploads = await mkdtemp(path.join(tmpdir(), "inventaris-uji-"));
  process.env.UPLOAD_DIR = uploads;
});
beforeEach(async () => {
  a = await reset();
  const c = await db.category.create({ data: { code: "E", name: "Logistik", types: { create: { number: 1, name: "Umum" } } }, include: { types: true } });
  const common = { categoryId: c.id, typeId: c.types[0].id, entryYear: 2026 };
  rice = (await db.item.create({ data: { ...common, code: "E1-2026-001", name: "Beras", tracking: "HABIS_PAKAI", unit: "kg", tracksExpiry: true } })).id;
  laptop = (await db.item.create({ data: { ...common, code: "E1-2026-002", name: "Laptop", tracking: "ASET", unit: "unit" } })).id;
  g1 = (await db.warehouse.create({ data: { code: "G1", name: "Gudang 1" } })).id;
});
// Setelah setiap skenario, buku besar harus cocok dengan stok fisik.
afterEach(async () => {
  for (const lot of await db.stockLot.findMany({ include: { movements: true } })) {
    expect(lot.movements.reduce((n, m) => n + m.quantity, 0)).toBe(lot.onHand);
    expect(lot.onHand).toBeGreaterThanOrEqual(0);
  }
});
afterAll(async () => {
  await rm(uploads, { recursive: true, force: true });
  await db.$disconnect();
});

const receipt = (over = {}) => ({
  itemId: String(rice), warehouseId: String(g1), quantity: "10", allocation: "UMUM", condition: "BAIK",
  receivedAt: day(0), expiresAt: day(90), source: "PEMBELIAN", ...over,
});
const donation = (over = {}) => ({
  donorName: "Ibu Sari", arrivedAt: day(0),
  lines: [{ name: "Beras", quantity: "20", unit: "kg", condition: "BAIK", expiresAt: day(30) }], ...over,
});
const issue = (over = {}) => ({
  itemId: String(rice), source: `${g1}:UMUM`, quantity: "5", purpose: "Baksos", startDate: day(0), personName: "Panitia", ...over,
});
const loan = (over = {}) => ({
  ...issue(), itemId: String(laptop), quantity: "2", personPhone: "0800", relation: "Relawan", dueDate: day(3), ...over,
});
const OK = { decision: "SETUJUI" };
const summary = (id: number) => stockSummary(a.ADMIN, id);

describe("donasi", () => {
  it("menambah stok hanya setelah verifikasi bendahara dan penerimaan inventaris", async () => {
    const d = await createDonation(a.RELAWAN, donation());
    const [line] = await db.donationLine.findMany();
    const receive = () => createReceipt(a.INVENTARIS, receipt({ quantity: "20", allocation: "DONASI" }), {}, line.id);
    await expect(receive()).rejects.toThrow("belum disetujui");
    for (const role of ["RELAWAN", "INVENTARIS", "PIMPINAN", "ADMIN"] as const) {
      await expect(verifyDonation(a[role], d.id, { ...OK, version: 1 })).rejects.toThrow("hak");
    }
    await verifyDonation(a.BENDAHARA, d.id, { ...OK, version: 1 });
    expect((await summary(rice)).total).toBe(0);
    await expect(createReceipt(a.RELAWAN, receipt(), {}, line.id)).rejects.toThrow("hak");
    const twice = await Promise.allSettled([receive(), receive()]);
    expect(twice.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await summary(rice)).available).toBe(20);
    expect(await db.receipt.findFirst()).toMatchObject({ source: "DONASI", sourceName: "Ibu Sari" });
    expect((await db.donation.findFirstOrThrow()).status).toBe("SELESAI");
  });

  it("menolak sumber donasi lewat penerimaan langsung", async () => {
    await expect(createReceipt(a.INVENTARIS, receipt({ source: "DONASI" }))).rejects.toMatchObject({ fields: { source: expect.any(String) } });
  });

  it("mengembalikan donasi yang ditolak ke relawan dan menolak persetujuan versi lama", async () => {
    const d = await createDonation(a.RELAWAN, donation());
    await expect(verifyDonation(a.BENDAHARA, d.id, { decision: "TOLAK", version: 1 })).rejects.toThrow("alasan");
    await verifyDonation(a.BENDAHARA, d.id, { decision: "TOLAK", reason: "Jumlah keliru", version: 1 });
    await expect(updateDonation(a.SEKRETARIAT, d.id, donation())).rejects.toThrow("tidak bisa");
    await updateDonation(a.RELAWAN, d.id, donation({ donorName: "Bu Sari" }));
    await expect(verifyDonation(a.BENDAHARA, d.id, { ...OK, version: 1 })).rejects.toThrow("berubah");
    await verifyDonation(a.BENDAHARA, d.id, { ...OK, version: 2 });
    await expect(updateDonation(a.RELAWAN, d.id, donation())).rejects.toThrow("tidak bisa");
  });

  it("relawan hanya melihat donasinya sendiri; antrean mendahulukan yang cepat kedaluwarsa", async () => {
    const late = await createDonation(a.RELAWAN, donation());
    const soon = await createDonation(a.INVENTARIS, donation({ lines: [{ name: "Roti", quantity: "1", unit: "dus", condition: "BAIK", expiresAt: day(2) }] }));
    expect((await listDonations(a.RELAWAN)).rows.map((r) => r.id)).toEqual([late.id]);
    expect(await getDonation(a.RELAWAN, soon.id)).toBeNull();
    expect((await listDonations(a.BENDAHARA, "MENUNGGU")).rows.map((r) => r.id)).toEqual([soon.id, late.id]);
    await expect(listDonations(a.KANTOR_CABANG)).rejects.toThrow("hak");
  });

  it("meminta alasan selisih dan mendukung barang yang tidak diterima", async () => {
    const d = await createDonation(a.RELAWAN, donation({
      lines: [...donation().lines, { name: "Kursi rusak", quantity: "1", unit: "unit", condition: "RUSAK" }],
    }));
    await verifyDonation(a.BENDAHARA, d.id, { ...OK, version: 1 });
    const [l1, l2] = await db.donationLine.findMany({ orderBy: { id: "asc" } });
    await expect(createReceipt(a.INVENTARIS, receipt({ quantity: "18" }), {}, l1.id)).rejects.toThrow("selisih");
    await createReceipt(a.INVENTARIS, receipt({ quantity: "18", note: "2 kg bocor" }), {}, l1.id);
    expect((await db.donation.findFirstOrThrow()).status).toBe("DISETUJUI");
    await declineLine(a.INVENTARIS, l2.id, { reason: "Tidak layak" });
    expect((await db.donation.findFirstOrThrow()).status).toBe("SELESAI");
  });

  it("memeriksa isi file, membatasi akses, dan membersihkan file saat gagal", async () => {
    const png = new File([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])], "a.png");
    await expect(createDonation(a.RELAWAN, donation(), { foto: new File(["<script>"], "a.png") })).rejects.toThrow("JPG");
    const d = await createDonation(a.INVENTARIS, donation(), { foto: png });
    const file = await db.attachment.findFirstOrThrow({ where: { donationId: d.id } });
    expect((await openAttachment(a.BENDAHARA, file.id))?.mime).toBe("image/png");
    expect(await openAttachment(a.RELAWAN, file.id)).toBeNull();
    await expect(updateDonation(a.RELAWAN, d.id, donation(), { foto: png })).rejects.toThrow();
    expect(await readdir(uploads)).toHaveLength(1);
  });
});

describe("penerimaan", () => {
  it("mewajibkan kedaluwarsa dan membuat kode per unit aset", async () => {
    await expect(createReceipt(a.INVENTARIS, receipt({ expiresAt: "" }))).rejects.toMatchObject({ fields: { expiresAt: expect.any(String) } });
    await expect(createReceipt(a.INVENTARIS, receipt({ receivedAt: day(1) }))).rejects.toMatchObject({ fields: { receivedAt: expect.any(String) } });
    await createReceipt(a.INVENTARIS, receipt({ itemId: String(laptop), quantity: "2", expiresAt: "", serials: "SN1\nSN2" }));
    await createReceipt(a.INVENTARIS, receipt({ itemId: String(laptop), quantity: "1", expiresAt: "" }));
    expect((await db.stockLot.findMany({ orderBy: { id: "asc" } })).map((l) => [l.unitCode, l.serialNumber])).toEqual([
      ["E1-2026-002/01", "SN1"], ["E1-2026-002/02", "SN2"], ["E1-2026-002/03", null],
    ]);
    await expect(createReceipt(a.INVENTARIS, receipt({ itemId: String(laptop), quantity: "1", expiresAt: "", serials: "SN1" }))).rejects.toThrow("sudah terdaftar");
    expect((await summary(laptop)).total).toBe(3);
  });

  it("melindungi barang dan gudang yang masih memiliki stok", async () => {
    await createReceipt(a.INVENTARIS, receipt());
    await expect(setItemArchived(a.INVENTARIS, rice, true)).rejects.toThrow("masih memiliki stok");
    await expect(setWarehouseArchived(a.INVENTARIS, g1, true)).rejects.toThrow("masih memiliki stok");
    await expect(updateItem(a.INVENTARIS, rice, { name: "Beras", tracking: "ASET", unit: "kg", minStock: "0" })).rejects.toThrow("Cara pencatatan");
  });
});

describe("pengeluaran", () => {
  it("wajib disetujui pimpinan dan mengambil yang paling cepat kedaluwarsa", async () => {
    await createReceipt(a.INVENTARIS, receipt({ expiresAt: day(90) }));
    await createReceipt(a.INVENTARIS, receipt({ expiresAt: day(10), quantity: "3" }));
    await createReceipt(a.INVENTARIS, receipt({ expiresAt: day(-1), quantity: "4" }));
    expect(await summary(rice)).toMatchObject({ total: 17, available: 13, unusable: 4 });
    const o = await createOutgoing(a.INVENTARIS, "KELUAR", issue());
    await expect(handOver(a.INVENTARIS, o.id, {})).rejects.toThrow("setelah disetujui");
    for (const role of ["INVENTARIS", "SEKRETARIAT", "ADMIN", "BENDAHARA"] as const) await expect(decideOutgoing(a[role], o.id, OK)).rejects.toThrow("hak");
    await decideOutgoing(a.PIMPINAN, o.id, OK);
    expect(await summary(rice)).toMatchObject({ total: 17, available: 8, reserved: 5 });
    await handOver(a.INVENTARIS, o.id, {});
    await expect(handOver(a.INVENTARIS, o.id, {})).rejects.toThrow();
    const lots = await db.stockLot.findMany({ orderBy: { id: "asc" } });
    expect(lots.map((l) => l.onHand)).toEqual([8, 0, 4]);
    expect(await summary(rice)).toMatchObject({ total: 12, available: 8, reserved: 0 });
  });

  it("tidak menyetujui melebihi stok walau diputuskan bersamaan", async () => {
    await createReceipt(a.INVENTARIS, receipt());
    const made = [];
    for (let i = 0; i < 4; i++) made.push(await createOutgoing(a.INVENTARIS, "KELUAR", issue({ quantity: "4" })));
    const results = await Promise.allSettled(made.map((o) => decideOutgoing(a.PIMPINAN, o.id, OK)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    const approved = await db.outgoing.findFirstOrThrow({ where: { status: "DISETUJUI" } });
    await cancelOutgoing(a.INVENTARIS, approved.id);
    expect((await summary(rice)).available).toBe(6);
  });

  it("memisahkan stok donasi dari stok operasional", async () => {
    await createReceipt(a.INVENTARIS, receipt());
    await expect(createOutgoing(a.INVENTARIS, "KELUAR", issue({ source: `${g1}:DONASI` }))).rejects.toThrow("tersedia hanya 0");
  });
});

describe("peminjaman", () => {
  const borrow = async (over = {}) => {
    await createReceipt(a.INVENTARIS, receipt({ itemId: String(laptop), quantity: "3", expiresAt: "" }));
    const o = await createOutgoing(a.SEKRETARIAT, "PINJAM", loan(over));
    await decideOutgoing(a.PIMPINAN, o.id, OK);
    return { o, units: (await db.stockLot.findMany({ orderBy: { id: "asc" } })).map((l) => String(l.id)) };
  };

  it("membedakan dipinjam dari tersedia, lalu menerima pengembalian bertahap", async () => {
    const { o, units } = await borrow();
    await expect(handOver(a.INVENTARIS, o.id, { lotIds: [units[0]], conditionBefore: "Baik" })).rejects.toThrow("tepat 2");
    await expect(handOver(a.INVENTARIS, o.id, { lotIds: units.slice(0, 2) })).rejects.toThrow("kondisi");
    await handOver(a.INVENTARIS, o.id, { lotIds: units.slice(0, 2), conditionBefore: "Baik" });
    expect(await summary(laptop)).toMatchObject({ total: 3, borrowed: 2, available: 1 });
    const [x, y] = await db.outgoingLot.findMany({ orderBy: { id: "asc" } });
    const back = (id: number, v: object) => returnLoan(a.INVENTARIS, o.id, { conditionAfter: "Dicek", entries: [{ id: String(id), ...v }] });
    await expect(back(x.id, { good: "2" })).rejects.toThrow("melebihi");
    await expect(back(x.id, {})).rejects.toThrow("Isi jumlah");
    await back(x.id, { damaged: "1" });
    expect(await summary(laptop)).toMatchObject({ total: 3, borrowed: 1, available: 1, unusable: 1 });
    const shown = async () => (await stockDetail(a.ADMIN, laptop)).lots.map((l) => [l.unitCode?.slice(-2), l.outgoingLots.length]);
    expect(await shown()).toEqual([["01", 0], ["02", 1], ["03", 0]]);
    await back(y.id, { lost: "1" });
    expect(await shown()).toEqual([["01", 0], ["03", 0]]);
    expect(await summary(laptop)).toMatchObject({ total: 2, borrowed: 0, available: 1, unusable: 1 });
    expect((await db.outgoing.findFirstOrThrow()).status).toBe("SELESAI");
  });

  it("menandai terlambat setelah lewat batas", async () => {
    const { o, units } = await borrow({ startDate: day(-5), dueDate: day(-1) });
    expect((await listOutgoing(a.ADMIN, "PINJAM", "TERLAMBAT")).total).toBe(0);
    await handOver(a.INVENTARIS, o.id, { lotIds: units.slice(0, 2), conditionBefore: "Baik" });
    expect((await listOutgoing(a.ADMIN, "PINJAM", "TERLAMBAT")).total).toBe(1);
  });

  it("mewajibkan identitas dan hubungan peminjam", async () => {
    await expect(createOutgoing(a.INVENTARIS, "PINJAM", loan({ relation: "", personPhone: "", dueDate: day(-1) }))).rejects.toMatchObject({
      fields: { relation: expect.any(String), personPhone: expect.any(String) },
    });
    await expect(createOutgoing(a.INVENTARIS, "PINJAM", loan({ dueDate: day(-1) }))).rejects.toMatchObject({ fields: { dueDate: expect.any(String) } });
  });
});
