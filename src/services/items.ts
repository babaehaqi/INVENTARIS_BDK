import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Tracking } from "@/generated/prisma/enums";
import { audit, diff } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse, uniqueOr } from "@/lib/errors";
import { assertCan, can, type Actor } from "@/lib/permissions";
import { assertNoStock, availability, lockItem } from "./stock";
import { checkbox, int, optionalText, text } from "./fields";

export const PAGE_SIZE = 20;

/** Barang beserta tipe, jenis, dan klasifikasinya. */
export const WITH_CLASS = { type: { include: { kind: { include: { category: true } } } } } as const;

const editable = z.object({
  name: text("Nama barang", 150),
  tracking: z.enum(Tracking, { error: "Pilih cara pencatatan." }),
  unit: text("Satuan", 30),
  brand: optionalText("Merek", 100),
  minStock: int("Batas stok menipis", 0, 1_000_000),
  tracksExpiry: checkbox,
  description: optionalText("Keterangan", 1000),
});
const SAME_NAME = "Barang dengan nama ini sudah ada di tipe tersebut. Tambahkan unitnya lewat Penerimaan.";
const creatable = editable.extend({
  typeId: int("Tipe", 1, 2_147_483_647),
});

export type ItemFilter = { q?: string; categoryId?: number; kindId?: number; archived?: boolean; page?: number };

export async function listItems(actor: Actor, filter: ItemFilter) {
  assertCan(actor, "barang.lihat");
  const q = filter.q?.trim().slice(0, 100);
  const where: Prisma.ItemWhereInput = {
    archivedAt: filter.archived && can(actor, "barang.kelola") ? { not: null } : null,
    type: { kind: { id: filter.kindId, categoryId: filter.categoryId } },
    ...(q && { OR: [{ name: { contains: q } }, { brand: { contains: q } }, { type: { name: { contains: q } } }, { lots: { some: { OR: [{ unitCode: { contains: q } }, { oldCode: { contains: q } }, { serialNumber: { contains: q } }, { label: { contains: q } }] } } }] }),
  };
  const total = await db.item.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, filter.page ?? 1), pages);
  const items = await db.item.findMany({
    where,
    include: WITH_CLASS,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  const groups = await availability(db, { itemId: { in: items.map((i) => i.id) } });
  const available = (id: number) => groups.filter((g) => g.itemId === id).reduce((n, g) => n + g.available, 0);
  return { items: items.map((i) => ({ ...i, available: available(i.id) })), total, page, pages };
}

export async function getItem(actor: Actor, id: number) {
  assertCan(actor, "barang.lihat");
  const item = await db.item.findUnique({ where: { id }, include: WITH_CLASS });
  if (item?.archivedAt && !can(actor, "barang.kelola")) return null;
  return item;
}

export async function createItem(actor: Actor, input: unknown) {
  assertCan(actor, "barang.kelola");
  const data = parse(creatable, input);
  return uniqueOr(
    db.$transaction(async (tx) => {
      const type = await tx.itemType.findUnique({ where: { id: data.typeId }, include: { kind: true } });
      if (!type) throw new AppError("Tipe tidak ditemukan.", { typeId: "Pilih tipe barang." });
      await tx.$queryRaw`SELECT id FROM Category WHERE id = ${type.kind.categoryId} FOR SHARE`;
      const category = await tx.category.findUniqueOrThrow({ where: { id: type.kind.categoryId } });
      if (category.archivedAt) throw new AppError("Klasifikasi ini sudah diarsipkan.", { typeId: "Pilih klasifikasi lain." });
      const item = await tx.item.create({ data });
      await audit(tx, actor, "BUAT", "Barang", { id: item.id, label: item.name });
      return item;
    }),
    "name",
    SAME_NAME,
  );
}

export async function updateItem(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "barang.kelola");
  const data = parse(editable, input);
  await uniqueOr(db.$transaction(async (tx) => {
    await lockItem(tx, id);
    const before = await tx.item.findUnique({ where: { id } });
    if (!before) throw new AppError("Barang tidak ditemukan.");
    if (before.archivedAt) throw new AppError("Pulihkan barang ini sebelum mengubahnya.");
    const changes = diff(before, data);
    if (!Object.keys(changes).length) return;
    if (changes.tracking && (await tx.stockLot.count({ where: { itemId: id } }))) {
      const message = "Cara pencatatan tidak bisa diubah karena barang sudah punya riwayat stok.";
      throw new AppError(message, { tracking: message });
    }
    await tx.item.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Barang", { id, label: data.name }, changes);
  }), "name", SAME_NAME);
}

export async function setItemArchived(actor: Actor, id: number, archived: boolean) {
  assertCan(actor, "barang.kelola");
  await db.$transaction(async (tx) => {
    await lockItem(tx, id);
    const item = await tx.item.findUnique({ where: { id }, include: WITH_CLASS });
    if (!item) throw new AppError("Barang tidak ditemukan.");
    if (!!item.archivedAt === archived) return;
    if (archived) await assertNoStock(tx, { itemId: id }, "Barang");
    else {
      await tx.$queryRaw`SELECT id FROM Category WHERE id = ${item.type.kind.categoryId} FOR SHARE`;
      const category = await tx.category.findUniqueOrThrow({ where: { id: item.type.kind.categoryId } });
      if (category.archivedAt) throw new AppError("Pulihkan klasifikasinya terlebih dahulu.");
    }
    await tx.item.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(tx, actor, archived ? "ARSIPKAN" : "PULIHKAN", "Barang", { id, label: item.name });
  });
}

/** Pilihan barang untuk formulir penerimaan. */
export async function itemOptions(actor: Actor) {
  assertCan(actor, "stok.kelola");
  return db.item.findMany({
    where: { archivedAt: null },
    select: { id: true, name: true, unit: true, tracking: true, tracksExpiry: true, type: { select: { name: true } } },
    orderBy: { name: "asc" },
  });
}
