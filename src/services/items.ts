import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Tracking } from "@/generated/prisma/enums";
import { audit, diff } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse } from "@/lib/errors";
import { assertCan, can, type Actor } from "@/lib/permissions";
import { checkbox, int, optionalText, text } from "./fields";

export const PAGE_SIZE = 20;

const editable = z.object({
  name: text("Nama barang", 150),
  tracking: z.enum(Tracking, { error: "Pilih cara pencatatan." }),
  unit: text("Satuan", 30),
  brand: optionalText("Merek", 100),
  minStock: int("Batas stok menipis", 0, 1_000_000),
  tracksExpiry: checkbox,
  description: optionalText("Keterangan", 1000),
});
const creatable = editable.extend({
  typeId: int("Tipe", 1, 2_147_483_647),
  entryYear: int("Tahun masuk", 1950, 2100),
});

export type ItemFilter = { q?: string; categoryId?: number; archived?: boolean; page?: number };

export async function listItems(actor: Actor, filter: ItemFilter) {
  assertCan(actor, "barang.lihat");
  const q = filter.q?.trim().slice(0, 100);
  const where: Prisma.ItemWhereInput = {
    archivedAt: filter.archived && can(actor, "barang.kelola") ? { not: null } : null,
    categoryId: filter.categoryId,
    ...(q && { OR: [{ name: { contains: q } }, { code: { contains: q } }, { brand: { contains: q } }] }),
  };
  const total = await db.item.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, filter.page ?? 1), pages);
  const items = await db.item.findMany({
    where,
    include: { category: true, type: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { items, total, page, pages };
}

export async function getItem(actor: Actor, id: number) {
  assertCan(actor, "barang.lihat");
  const item = await db.item.findUnique({ where: { id }, include: { category: true, type: true } });
  if (item?.archivedAt && !can(actor, "barang.kelola")) return null;
  return item;
}

export async function createItem(actor: Actor, input: unknown) {
  assertCan(actor, "barang.kelola");
  const data = parse(creatable, input);
  return db.$transaction(async (tx) => {
    const type = await tx.itemType.findUnique({ where: { id: data.typeId } });
    if (!type) throw new AppError("Tipe tidak ditemukan.", { typeId: "Pilih tipe barang." });
    await tx.$queryRaw`SELECT id FROM Category WHERE id = ${type.categoryId} FOR SHARE`;
    const category = await tx.category.findUniqueOrThrow({ where: { id: type.categoryId } });
    if (category.archivedAt) throw new AppError("Kategori ini sudah diarsipkan.", { typeId: "Pilih kategori lain." });

    const prefix = `${category.code}${type.number}-${data.entryYear}`;
    // Kenaikan atomik: dua petugas yang menyimpan bersamaan tetap mendapat nomor berbeda.
    await tx.$executeRaw`INSERT INTO ItemSequence (prefix, last) VALUES (${prefix}, 1) ON DUPLICATE KEY UPDATE last = last + 1`;
    const { last } = await tx.itemSequence.findUniqueOrThrow({ where: { prefix } });
    const code = `${prefix}-${String(last).padStart(3, "0")}`;

    const item = await tx.item.create({ data: { ...data, code, categoryId: category.id } });
    await audit(tx, actor, "BUAT", "Barang", { id: item.id, label: `${code} ${item.name}` });
    return item;
  });
}

export async function updateItem(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "barang.kelola");
  const data = parse(editable, input);
  await db.$transaction(async (tx) => {
    const before = await tx.item.findUnique({ where: { id } });
    if (!before) throw new AppError("Barang tidak ditemukan.");
    if (before.archivedAt) throw new AppError("Pulihkan barang ini sebelum mengubahnya.");
    const changes = diff(before, data);
    if (!Object.keys(changes).length) return;
    await tx.item.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Barang", { id, label: `${before.code} ${data.name}` }, changes);
  });
}

export async function setItemArchived(actor: Actor, id: number, archived: boolean) {
  assertCan(actor, "barang.kelola");
  await db.$transaction(async (tx) => {
    const item = await tx.item.findUnique({ where: { id } });
    if (!item) throw new AppError("Barang tidak ditemukan.");
    if (!!item.archivedAt === archived) return;
    if (!archived) {
      await tx.$queryRaw`SELECT id FROM Category WHERE id = ${item.categoryId} FOR SHARE`;
      const category = await tx.category.findUniqueOrThrow({ where: { id: item.categoryId } });
      if (category.archivedAt) throw new AppError("Pulihkan kategorinya terlebih dahulu.");
    }
    await tx.item.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(tx, actor, archived ? "ARSIPKAN" : "PULIHKAN", "Barang", { id, label: `${item.code} ${item.name}` });
  });
}
