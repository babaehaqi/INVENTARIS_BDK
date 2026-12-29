import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Allocation, type OutgoingKind, type OutgoingStatus } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { AppError, parse } from "@/lib/errors";
import { documentNumber, today } from "@/lib/numbering";
import { assertCan, can, type Actor } from "@/lib/permissions";
import { date, id, optionalText, quantity, text } from "./fields";
import { availability, lockItem, move, outstanding, usable } from "./stock";

const PAGE_SIZE = 20;
const ENTITY = { KELUAR: "Pengeluaran", PINJAM: "Peminjaman" } as const;

const common = z.object({
  itemId: id("Barang"),
  /** Bentuknya "idLokasi:PERUNTUKAN", sesuai pilihan sumber stok di formulir. */
  source: z
    .string({ error: "Pilih sumber stok." })
    .regex(/^\d{1,9}:[A-Z]+$/, "Pilih sumber stok.")
    .transform((v) => ({ warehouseId: Number(v.split(":")[0]), allocation: v.split(":")[1] }))
    .pipe(z.object({ warehouseId: z.number().int().positive(), allocation: z.enum(Allocation) })),
  quantity,
  purpose: text("Keperluan", 500),
  startDate: date("Tanggal"),
  personPosition: optionalText("Jabatan", 100),
  institution: optionalText("Divisi atau instansi", 150),
  note: optionalText("Keterangan", 1000),
});
const issueSchema = common.extend({ personName: text("Nama penerima", 150), personPhone: optionalText("Nomor telepon", 30) });
const loanSchema = common
  .extend({
    personName: text("Nama peminjam", 150),
    personPhone: text("Nomor telepon", 30),
    relation: text("Hubungan dengan yayasan", 200),
    dueDate: date("Batas pengembalian"),
  })
  .refine((v) => v.dueDate >= v.startDate, { path: ["dueDate"], message: "Batas pengembalian tidak boleh sebelum tanggal pinjam." });

async function assertAvailable(tx: Tx, o: { itemId: number; warehouseId: number; allocation: Allocation; quantity: number }) {
  const group = (await availability(tx, { itemId: o.itemId, warehouseId: o.warehouseId })).find((g) => g.allocation === o.allocation);
  const available = group?.available ?? 0;
  if (o.quantity > available) {
    const message = `Stok yang tersedia hanya ${available}.`;
    throw new AppError(message, { quantity: message });
  }
}

/** Kunci dokumen lalu barangnya, selalu dalam urutan ini. */
async function lockOutgoing(tx: Tx, outgoingId: number) {
  const [row] = await tx.$queryRaw<{ itemId: number }[]>`SELECT itemId FROM Outgoing WHERE id = ${outgoingId} FOR UPDATE`;
  if (!row) throw new AppError("Data tidak ditemukan.");
  await lockItem(tx, row.itemId);
  return tx.outgoing.findUniqueOrThrow({ where: { id: outgoingId }, include: { item: true } });
}

const label = (o: { number: string; quantity: number; item: { name: string; unit: string } }) =>
  `${o.number} ${o.item.name}, ${o.quantity} ${o.item.unit}`;

export async function createOutgoing(actor: Actor, kind: OutgoingKind, input: unknown) {
  assertCan(actor, "stok.kelola");
  const { source, ...data } = kind === "PINJAM" ? parse(loanSchema, input) : parse(issueSchema, input);
  return db.$transaction(async (tx) => {
    await lockItem(tx, data.itemId);
    const item = await tx.item.findUnique({ where: { id: data.itemId } });
    if (!item || item.archivedAt) throw new AppError("Pilih barang yang aktif.", { itemId: "Pilih barang yang aktif." });
    await assertAvailable(tx, { ...source, itemId: item.id, quantity: data.quantity });
    const number = await documentNumber(tx, kind === "PINJAM" ? "PJ" : "KL");
    const row = await tx.outgoing.create({ data: { ...data, ...source, kind, number, createdById: actor.id }, include: { item: true } });
    await audit(tx, actor, "BUAT", ENTITY[kind], { id: row.id, label: label(row) });
    return row;
  });
}

export async function decideOutgoing(actor: Actor, outgoingId: number, input: unknown) {
  assertCan(actor, "keluar.setujui");
  const data = parse(z.object({ decision: z.enum(["SETUJUI", "TOLAK"]), reason: optionalText("Catatan", 500) }), input);
  const reject = data.decision === "TOLAK";
  if (reject && !data.reason) throw new AppError("Tulis alasan penolakan.", { reason: "Tulis alasan penolakan." });
  await db.$transaction(async (tx) => {
    const row = await lockOutgoing(tx, outgoingId);
    if (row.status !== "DIAJUKAN") throw new AppError("Permintaan ini sudah diproses.");
    if (row.createdById === actor.id) throw new AppError("Permintaan yang Anda buat harus disetujui orang lain.");
    if (!reject) await assertAvailable(tx, row);
    await tx.outgoing.update({
      where: { id: row.id },
      data: { status: reject ? "DITOLAK" : "DISETUJUI", decisionNote: data.reason, decidedById: actor.id, decidedAt: new Date() },
    });
    await audit(tx, actor, data.decision, ENTITY[row.kind], { id: row.id, label: label(row) });
  });
}

export async function cancelOutgoing(actor: Actor, outgoingId: number) {
  assertCan(actor, "stok.kelola");
  await db.$transaction(async (tx) => {
    const row = await lockOutgoing(tx, outgoingId);
    if (row.status !== "DIAJUKAN" && row.status !== "DISETUJUI") throw new AppError("Permintaan ini tidak bisa dibatalkan lagi.");
    await tx.outgoing.update({ where: { id: row.id }, data: { status: "DIBATALKAN" } });
    await audit(tx, actor, "BATALKAN", ENTITY[row.kind], { id: row.id, label: label(row) });
  });
}

type Source = { itemId: number; warehouseId: number; allocation: Allocation };

/** Lot yang bisa diserahkan, paling cepat kedaluwarsa lebih dulu. */
async function eligibleLots(client: Tx | typeof db, o: Source) {
  const lots = await client.stockLot.findMany({
    where: { itemId: o.itemId, warehouseId: o.warehouseId, allocation: o.allocation, ...usable() },
  });
  return lots.sort((a, b) => (a.expiresAt?.getTime() ?? Infinity) - (b.expiresAt?.getTime() ?? Infinity) || a.id - b.id);
}

function pickLots<T extends { onHand: number }>(lots: T[], needed: number) {
  const picked: { lot: T; quantity: number }[] = [];
  for (const lot of lots) {
    if (!needed) break;
    const take = Math.min(lot.onHand, needed);
    picked.push({ lot, quantity: take });
    needed -= take;
  }
  if (needed) throw new AppError("Stok yang layak pakai tidak mencukupi. Batalkan permintaan ini atau tambah stok terlebih dahulu.");
  return picked;
}

export async function handoverOptions(actor: Actor, o: Source & { quantity: number; item: { tracking: string } }) {
  assertCan(actor, "stok.kelola");
  const lots = await eligibleLots(db, o);
  if (o.item.tracking === "ASET") return { units: lots, plan: null };
  try {
    return { units: null, plan: pickLots(lots, o.quantity) };
  } catch {
    return { units: null, plan: [] };
  }
}

export async function handOver(actor: Actor, outgoingId: number, input: unknown) {
  assertCan(actor, "stok.kelola");
  const data = parse(z.object({ lotIds: z.array(id("Unit")).default([]), conditionBefore: optionalText("Kondisi saat diserahkan", 500) }), input);
  await db.$transaction(
    async (tx) => {
      const row = await lockOutgoing(tx, outgoingId);
      if (row.status !== "DISETUJUI") throw new AppError("Barang hanya bisa diserahkan setelah disetujui.");
      if (row.kind === "PINJAM" && !data.conditionBefore) {
        throw new AppError("Catat kondisi barang.", { conditionBefore: "Kondisi saat diserahkan wajib diisi." });
      }
      let lots = await eligibleLots(tx, row);
      if (row.item.tracking === "ASET") {
        lots = lots.filter((l) => data.lotIds.includes(l.id));
        if (lots.length !== row.quantity || new Set(data.lotIds).size !== row.quantity) {
          throw new AppError(`Pilih tepat ${row.quantity} unit.`, { lotIds: `Pilih tepat ${row.quantity} unit.` });
        }
      }
      const loan = row.kind === "PINJAM";
      for (const { lot, quantity: taken } of pickLots(lots, row.quantity)) {
        await move(tx, actor, lot, row.kind, -taken, `${row.number}: ${row.purpose}`, row.id);
        await tx.outgoingLot.create({ data: { outgoingId: row.id, lotId: lot.id, quantity: taken } });
      }
      await tx.outgoing.update({
        where: { id: row.id },
        data: { status: loan ? "DIPINJAM" : "SELESAI", handedAt: new Date(), conditionBefore: data.conditionBefore },
      });
      await audit(tx, actor, "SERAHKAN", ENTITY[row.kind], { id: row.id, label: label(row) });
    },
    { timeout: 20_000 },
  );
}

const count = z.string().optional().transform((v) => v?.trim() || "0").pipe(z.string().regex(/^\d{1,7}$/, "Isi dengan angka.").transform(Number));
const returnSchema = z.object({
  entries: z.array(z.object({ id: id("Barang"), good: count, damaged: count, lost: count })),
  conditionAfter: text("Kondisi setelah dikembalikan", 500),
});

/** Bisa dilakukan bertahap. Barang rusak kembali ke lokasi tetapi tidak dihitung tersedia. */
export async function returnLoan(actor: Actor, outgoingId: number, input: unknown) {
  assertCan(actor, "stok.kelola");
  const data = parse(returnSchema, input);
  await db.$transaction(
    async (tx) => {
      const row = await lockOutgoing(tx, outgoingId);
      if (row.kind !== "PINJAM" || row.status !== "DIPINJAM") throw new AppError("Barang ini tidak sedang dipinjam.");
      const lines = await tx.outgoingLot.findMany({ where: { outgoingId: row.id }, include: { lot: true } });
      let remaining = 0;
      let processed = 0;
      for (const line of lines) {
        const left = outstanding(line);
        const entry = data.entries.find((e) => e.id === line.id) ?? { good: 0, damaged: 0, lost: 0 };
        const sum = entry.good + entry.damaged + entry.lost;
        if (sum > left) throw new AppError(`Jumlah kembali melebihi yang dipinjam. Sisa pinjaman: ${left}.`);
        remaining += left - sum;
        processed += sum;
        if (!sum) continue;
        await tx.outgoingLot.update({
          where: { id: line.id },
          data: { returnedGood: { increment: entry.good }, returnedDamaged: { increment: entry.damaged }, lost: { increment: entry.lost } },
        });
        const { lot } = line;
        if (entry.good) await move(tx, actor, lot, "KEMBALI", entry.good, `Kembali dari ${row.number}, kondisi baik`, row.id);
        if (entry.damaged) {
          const target = lot.unitCode
            ? await tx.stockLot.update({ where: { id: lot.id }, data: { condition: "RUSAK" } })
            : await tx.stockLot.create({
                data: {
                  itemId: lot.itemId, warehouseId: lot.warehouseId, receiptId: lot.receiptId, allocation: lot.allocation,
                  expiresAt: lot.expiresAt, condition: "RUSAK", onHand: 0,
                },
              });
          await move(tx, actor, target, "KEMBALI", entry.damaged, `Kembali dari ${row.number}, kondisi rusak`, row.id);
        }
        // Stok fisik sudah berkurang saat dipinjam, jadi hilang dicatat dengan perubahan nol.
        if (entry.lost) await move(tx, actor, lot, "HILANG", 0, `${entry.lost} ${row.item.unit} hilang pada ${row.number}`, row.id);
      }
      if (!processed) throw new AppError("Isi jumlah barang yang dikembalikan.");
      await tx.outgoing.update({
        where: { id: row.id },
        data: {
          conditionAfter: [row.conditionAfter, data.conditionAfter].filter(Boolean).join("\n").slice(0, 1000),
          ...(remaining === 0 && { status: "SELESAI", returnedAt: new Date() }),
        },
      });
      await audit(tx, actor, "KEMBALIKAN", ENTITY[row.kind], { id: row.id, label: `${row.number} ${row.item.name}, ${processed} ${row.item.unit}` });
    },
    { timeout: 20_000 },
  );
}

export const isLate = (o: { status: OutgoingStatus; dueDate: Date | null }) => o.status === "DIPINJAM" && !!o.dueDate && o.dueDate < today();
export const lateWhere = (): Prisma.OutgoingWhereInput => ({ status: "DIPINJAM", dueDate: { lt: today() } });

export async function listOutgoing(actor: Actor, kind: OutgoingKind, status?: OutgoingStatus | "TERLAMBAT", pageInput = 1) {
  assertCan(actor, "stok.lihat");
  const where: Prisma.OutgoingWhereInput = { kind, ...(status === "TERLAMBAT" ? lateWhere() : { status }) };
  const total = await db.outgoing.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, pageInput), pages);
  const rows = await db.outgoing.findMany({ where, include: { item: true }, orderBy: { id: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  return { rows, total, page, pages };
}

export async function getOutgoing(actor: Actor, kind: OutgoingKind, outgoingId: number) {
  assertCan(actor, "stok.lihat");
  return db.outgoing.findFirst({
    where: { id: outgoingId, kind },
    include: {
      item: true,
      warehouse: true,
      createdBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      lots: { include: { lot: true }, orderBy: { id: "asc" } },
    },
  });
}

/** Pekerjaan yang menunggu tindakan pengguna ini, untuk dashboard. */
export async function pendingTasks(actor: Actor) {
  const tasks: { label: string; href: string; count: number }[] = [];
  const add = async (label: string, href: string, n: Promise<number>) => tasks.push({ label, href, count: await n });
  if (can(actor, "donasi.verifikasi")) {
    await add("Donasi menunggu verifikasi", "/donasi?status=MENUNGGU", db.donation.count({ where: { status: "MENUNGGU" } }));
  }
  if (can(actor, "keluar.setujui")) {
    await add("Peminjaman menunggu persetujuan", "/peminjaman?status=DIAJUKAN", db.outgoing.count({ where: { kind: "PINJAM", status: "DIAJUKAN" } }));
    await add("Pengeluaran menunggu persetujuan", "/pengeluaran?status=DIAJUKAN", db.outgoing.count({ where: { kind: "KELUAR", status: "DIAJUKAN" } }));
  }
  if (can(actor, "stok.kelola")) {
    await add("Donasi siap diterima", "/donasi?status=DISETUJUI", db.donation.count({ where: { status: "DISETUJUI" } }));
    await add("Peminjaman siap diserahkan", "/peminjaman?status=DISETUJUI", db.outgoing.count({ where: { kind: "PINJAM", status: "DISETUJUI" } }));
    await add("Pengeluaran siap diserahkan", "/pengeluaran?status=DISETUJUI", db.outgoing.count({ where: { kind: "KELUAR", status: "DISETUJUI" } }));
    await add("Pinjaman terlambat kembali", "/peminjaman?status=TERLAMBAT", db.outgoing.count({ where: { kind: "PINJAM", ...lateWhere() } }));
  }
  if (can(actor, "barang.kelola")) {
    await add("Unit perlu diperiksa", "/unit", db.stockLot.count({ where: { checkNote: { not: null } } }));
  }
  if (can(actor, "donasi.input")) {
    await add("Donasi Anda perlu diperbaiki", "/donasi?status=DITOLAK", db.donation.count({ where: { status: "DITOLAK", createdById: actor.id } }));
  }
  return tasks.filter((t) => t.count);
}
