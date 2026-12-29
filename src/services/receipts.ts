import { z } from "zod";
import { Allocation, Condition } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse, uniqueOr } from "@/lib/errors";
import { documentNumber, nextNumber, today } from "@/lib/numbering";
import { assertCan, type Actor } from "@/lib/permissions";
import { finishDonationIfDone, lockDonation } from "./donations";
import { date, id, optionalDate, optionalText, quantity } from "./fields";
import { withUploads, type Uploads } from "./files";
import { lockItem, move } from "./stock";

const PAGE_SIZE = 20;
const MAX_UNITS = 100;

const base = z.object({
  itemId: id("Barang"),
  warehouseId: id("Gudang"),
  quantity,
  allocation: z.enum(Allocation, { error: "Pilih peruntukan." }),
  condition: z.enum(Condition, { error: "Pilih kondisi." }),
  receivedAt: date("Tanggal penerimaan").refine((d) => d <= today(), "Tanggal penerimaan tidak boleh di masa depan."),
  expiresAt: optionalDate("Tanggal kedaluwarsa"),
  serials: z.string().max(12_000).optional().transform((v) => (v ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean)),
  note: optionalText("Keterangan", 1000),
});
// Sumber DONASI sengaja tidak ada: donasi hanya bisa masuk lewat donasi yang sudah diverifikasi.
const direct = base.extend({
  source: z.enum(["PEMBELIAN", "SALDO_AWAL", "LAINNYA"], { error: "Pilih sumber barang." }),
  sourceName: optionalText("Asal barang", 150),
});

const fail = (field: string, message: string): never => {
  throw new AppError(message, { [field]: message });
};

export async function createReceipt(actor: Actor, input: unknown, uploads: Uploads = {}, donationLineId?: number) {
  assertCan(actor, "stok.kelola");
  const data = donationLineId ? { ...parse(base, input), source: "DONASI" as const, sourceName: null } : parse(direct, input);
  const { serials, ...fields } = data;
  const found = donationLineId ? await db.donationLine.findUnique({ where: { id: donationLineId } }) : null;
  if (donationLineId && !found) throw new AppError("Barang donasi tidak ditemukan.");

  return withUploads(uploads, (files) =>
    uniqueOr(
      db.$transaction(
        async (tx) => {
          let sourceName = fields.sourceName;
          if (found) {
            const donation = await lockDonation(tx, found.donationId);
            const line = await tx.donationLine.findUnique({ where: { id: found.id }, include: { receipt: true } });
            if (!line || donation.status !== "DISETUJUI") throw new AppError("Donasi ini belum disetujui bendahara.");
            if (line.receipt || line.declinedReason) throw new AppError("Barang donasi ini sudah diproses.");
            if (line.quantity !== fields.quantity && !fields.note) {
              fail("note", `Jumlah berbeda dari catatan donasi (${line.quantity} ${line.unit}). Jelaskan selisihnya.`);
            }
            sourceName = donation.donorName;
          }
          await lockItem(tx, fields.itemId);
          await tx.$queryRaw`SELECT id FROM Warehouse WHERE id = ${fields.warehouseId} FOR SHARE`;
          const item = await tx.item.findUnique({ where: { id: fields.itemId } });
          const warehouse = await tx.warehouse.findUnique({ where: { id: fields.warehouseId } });
          if (!item || item.archivedAt) return fail("itemId", "Pilih barang yang aktif.");
          if (!warehouse || warehouse.archivedAt) return fail("warehouseId", "Pilih gudang yang aktif.");
          if (item.tracksExpiry && !fields.expiresAt) fail("expiresAt", "Barang ini wajib memiliki tanggal kedaluwarsa.");

          const asset = item.tracking === "ASET";
          if (asset && fields.quantity > MAX_UNITS) fail("quantity", `Maksimal ${MAX_UNITS} unit aset per penerimaan.`);
          if (!asset && serials.length) fail("serials", "Nomor seri hanya untuk aset.");
          if (serials.length > fields.quantity) fail("serials", "Nomor seri lebih banyak daripada jumlah unit.");
          if (serials.some((s) => s.length > 100)) fail("serials", "Nomor seri maksimal 100 karakter.");
          if (new Set(serials.map((s) => s.toLowerCase())).size !== serials.length) fail("serials", "Ada nomor seri yang sama.");

          const number = await documentNumber(tx, "PN");
          const receipt = await tx.receipt.create({
            data: { ...fields, sourceName, number, donationLineId: found?.id, createdById: actor.id, attachments: { create: files } },
          });
          const lot = {
            itemId: item.id,
            warehouseId: warehouse.id,
            receiptId: receipt.id,
            allocation: fields.allocation,
            condition: fields.condition,
            expiresAt: fields.expiresAt,
            onHand: 0,
          };
          const reason = `Penerimaan ${number}`;
          for (let i = 0; i < (asset ? fields.quantity : 1); i++) {
            const unit = asset
              ? { unitCode: `${item.code}/${String(await nextNumber(tx, `U-${item.id}`)).padStart(2, "0")}`, serialNumber: serials[i] ?? null }
              : {};
            await move(tx, actor, await tx.stockLot.create({ data: { ...lot, ...unit } }), "MASUK", asset ? 1 : fields.quantity, reason);
          }
          if (found) await finishDonationIfDone(tx, found.donationId);
          await audit(tx, actor, "BUAT", "Penerimaan", { id: receipt.id, label: `${number} ${item.name}, ${fields.quantity} ${item.unit}` });
          return receipt;
        },
        { timeout: 20_000 },
      ),
      "serials",
      "Nomor seri ini sudah terdaftar untuk barang tersebut.",
    ),
  );
}

/** Data barang donasi yang siap diterima, untuk mengisi formulir. */
export async function pendingLine(actor: Actor, lineId: number) {
  assertCan(actor, "stok.kelola");
  return db.donationLine.findFirst({
    where: { id: lineId, declinedReason: null, receipt: { is: null }, donation: { status: "DISETUJUI" } },
    include: { donation: true },
  });
}

export async function listReceipts(actor: Actor, pageInput = 1) {
  assertCan(actor, "stok.lihat");
  const total = await db.receipt.count();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, pageInput), pages);
  const rows = await db.receipt.findMany({
    include: { item: true, warehouse: true },
    orderBy: { id: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { rows, total, page, pages };
}

export async function getReceipt(actor: Actor, receiptId: number) {
  assertCan(actor, "stok.lihat");
  return db.receipt.findUnique({
    where: { id: receiptId },
    include: {
      item: true,
      warehouse: true,
      createdBy: { select: { name: true } },
      donationLine: { include: { donation: { select: { id: true, number: true } } } },
      lots: { where: { unitCode: { not: null } }, orderBy: { id: "asc" } },
      attachments: { orderBy: { id: "asc" } },
    },
  });
}
