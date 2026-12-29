import { z } from "zod";
import { audit, diff } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse, uniqueOr } from "@/lib/errors";
import { assertCan, type Actor } from "@/lib/permissions";
import { int, optionalText, text } from "./fields";
import { assertNoStock } from "./stock";

const categoryFields = z.object({ name: text("Nama kategori", 100), description: optionalText("Keterangan", 500) });
const categoryCreate = categoryFields.extend({
  code: z.string().trim().toUpperCase().regex(/^[A-Z]$/, "Kode berupa satu huruf A–Z."),
});
const typeCreate = z.object({ number: int("Nomor tipe", 1, 99), name: text("Nama tipe", 100) });
const warehouseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,10}$/, "Kode 1–10 huruf, angka, atau tanda hubung."),
  name: text("Nama gudang", 100),
  address: optionalText("Alamat", 500),
});

export async function listCategories(actor: Actor) {
  assertCan(actor, "master.lihat");
  return db.category.findMany({
    include: { types: { orderBy: { number: "asc" } }, _count: { select: { items: { where: { archivedAt: null } } } } },
    orderBy: { code: "asc" },
  });
}

/** Pilihan untuk formulir dan filter barang; boleh dilihat semua peran. */
export async function categoryOptions(actor: Actor) {
  assertCan(actor, "barang.lihat");
  return db.category.findMany({
    where: { archivedAt: null },
    select: {
      id: true,
      code: true,
      name: true,
      types: { select: { id: true, number: true, name: true }, orderBy: { number: "asc" } },
    },
    orderBy: { code: "asc" },
  });
}

export async function createCategory(actor: Actor, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(categoryCreate, input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const row = await tx.category.create({ data });
      await audit(tx, actor, "BUAT", "Kategori", { id: row.id, label: `${row.code} ${row.name}` }, diff({}, data));
    }),
    "code",
    "Kode kategori ini sudah dipakai.",
  );
}

export async function updateCategory(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(categoryFields, input);
  await db.$transaction(async (tx) => {
    const before = await tx.category.findUnique({ where: { id } });
    if (!before) throw new AppError("Kategori tidak ditemukan.");
    const changes = diff(before, data);
    if (!Object.keys(changes).length) return;
    await tx.category.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Kategori", { id, label: `${before.code} ${data.name}` }, changes);
  });
}

export async function setCategoryArchived(actor: Actor, id: number, archived: boolean) {
  assertCan(actor, "master.kelola");
  await db.$transaction(async (tx) => {
    // Kunci baris agar barang baru tidak masuk bersamaan dengan pengarsipan.
    await tx.$queryRaw`SELECT id FROM Category WHERE id = ${id} FOR UPDATE`;
    const row = await tx.category.findUnique({ where: { id } });
    if (!row) throw new AppError("Kategori tidak ditemukan.");
    if (!!row.archivedAt === archived) return;
    if (archived && (await tx.item.count({ where: { categoryId: id, archivedAt: null } }))) {
      throw new AppError("Kategori masih dipakai barang aktif, jadi belum bisa diarsipkan.");
    }
    await tx.category.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(tx, actor, archived ? "ARSIPKAN" : "PULIHKAN", "Kategori", { id, label: `${row.code} ${row.name}` });
  });
}

export async function createType(actor: Actor, categoryId: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(typeCreate, input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const category = await tx.category.findUnique({ where: { id: categoryId } });
      if (!category) throw new AppError("Kategori tidak ditemukan.");
      const row = await tx.itemType.create({ data: { ...data, categoryId } });
      await audit(tx, actor, "BUAT", "Tipe", { id: row.id, label: `${category.code}${row.number} ${row.name}` }, diff({}, data));
    }),
    "number",
    "Nomor tipe ini sudah dipakai di kategori tersebut.",
  );
}

export async function renameType(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(typeCreate.pick({ name: true }), input);
  await db.$transaction(async (tx) => {
    const before = await tx.itemType.findUnique({ where: { id }, include: { category: true } });
    if (!before) throw new AppError("Tipe tidak ditemukan.");
    if (before.name === data.name) return;
    await tx.itemType.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Tipe", { id, label: `${before.category.code}${before.number} ${data.name}` }, diff(before, data));
  });
}

export async function listWarehouses(actor: Actor) {
  assertCan(actor, "master.lihat");
  return db.warehouse.findMany({ orderBy: { code: "asc" } });
}

export async function saveWarehouse(actor: Actor, id: number | null, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(warehouseSchema, input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const before = id ? await tx.warehouse.findUnique({ where: { id } }) : null;
      if (id && !before) throw new AppError("Gudang tidak ditemukan.");
      const changes = diff(before ?? {}, data);
      if (!Object.keys(changes).length) return;
      const row = id ? await tx.warehouse.update({ where: { id }, data }) : await tx.warehouse.create({ data });
      await audit(tx, actor, id ? "UBAH" : "BUAT", "Gudang", { id: row.id, label: `${row.code} ${row.name}` }, changes);
    }),
    "code",
    "Kode gudang ini sudah dipakai.",
  );
}

export async function setWarehouseArchived(actor: Actor, id: number, archived: boolean) {
  assertCan(actor, "master.kelola");
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Warehouse WHERE id = ${id} FOR UPDATE`;
    const row = await tx.warehouse.findUnique({ where: { id } });
    if (!row) throw new AppError("Gudang tidak ditemukan.");
    if (!!row.archivedAt === archived) return;
    if (archived) await assertNoStock(tx, { warehouseId: id }, "Gudang");
    await tx.warehouse.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(tx, actor, archived ? "ARSIPKAN" : "PULIHKAN", "Gudang", { id, label: `${row.code} ${row.name}` });
  });
}

export async function warehouseOptions(actor: Actor) {
  assertCan(actor, "stok.kelola");
  return db.warehouse.findMany({ where: { archivedAt: null }, select: { id: true, name: true }, orderBy: { code: "asc" } });
}
