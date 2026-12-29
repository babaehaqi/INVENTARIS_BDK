import { z } from "zod";
import { audit, diff } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse, uniqueOr } from "@/lib/errors";
import { classCode, pad } from "@/lib/item-code";
import { assertCan, type Actor } from "@/lib/permissions";
import { int, optionalText, text } from "./fields";
import { assertNoStock } from "./stock";

const categoryFields = z.object({ name: text("Nama klasifikasi", 100), description: optionalText("Keterangan", 500) });
const categoryCreate = categoryFields.extend({
  code: z.string().trim().toUpperCase().regex(/^[A-Z]$/, "Kode berupa satu huruf A–Z."),
});
const numbered = (label: string) => z.object({ number: int(`Nomor ${label}`, 1, 99), name: text(`Nama ${label}`, 100) });
const kindCreate = numbered("jenis");
const typeCreate = numbered("tipe");
const warehouseSchema = z.object({
  code: z.string().trim().regex(/^0?[1-9]$|^[1-9]\d$/, "Kode berupa angka 1–99.").transform((v) => v.padStart(2, "0")),
  name: text("Nama lokasi", 100),
  address: optionalText("Alamat", 500),
});

const tree = {
  kinds: { orderBy: { number: "asc" }, include: { types: { orderBy: { number: "asc" }, include: { _count: { select: { items: { where: { archivedAt: null } } } } } } } },
} as const;

export async function listCategories(actor: Actor) {
  assertCan(actor, "master.lihat");
  return db.category.findMany({ include: tree, orderBy: { code: "asc" } });
}

export async function getCategory(actor: Actor, id: number) {
  assertCan(actor, "master.lihat");
  return db.category.findUnique({ where: { id }, include: tree });
}

/** Pilihan untuk formulir dan filter barang; boleh dilihat semua peran. */
export async function categoryOptions(actor: Actor) {
  assertCan(actor, "barang.lihat");
  const numberedFields = { id: true, number: true, name: true } as const;
  return db.category.findMany({
    where: { archivedAt: null },
    select: {
      id: true,
      code: true,
      name: true,
      kinds: { select: { ...numberedFields, types: { select: numberedFields, orderBy: { number: "asc" } } }, orderBy: { number: "asc" } },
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
      await audit(tx, actor, "BUAT", "Klasifikasi", { id: row.id, label: `${row.code} ${row.name}` }, diff({}, data));
    }),
    "code",
    "Kode klasifikasi ini sudah dipakai.",
  );
}

export async function updateCategory(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(categoryFields, input);
  await db.$transaction(async (tx) => {
    const before = await tx.category.findUnique({ where: { id } });
    if (!before) throw new AppError("Klasifikasi tidak ditemukan.");
    const changes = diff(before, data);
    if (!Object.keys(changes).length) return;
    await tx.category.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Klasifikasi", { id, label: `${before.code} ${data.name}` }, changes);
  });
}

export async function setCategoryArchived(actor: Actor, id: number, archived: boolean) {
  assertCan(actor, "master.kelola");
  await db.$transaction(async (tx) => {
    // Kunci baris agar barang baru tidak masuk bersamaan dengan pengarsipan.
    await tx.$queryRaw`SELECT id FROM Category WHERE id = ${id} FOR UPDATE`;
    const row = await tx.category.findUnique({ where: { id } });
    if (!row) throw new AppError("Klasifikasi tidak ditemukan.");
    if (!!row.archivedAt === archived) return;
    if (archived && (await tx.item.count({ where: { type: { kind: { categoryId: id } }, archivedAt: null } }))) {
      throw new AppError("Klasifikasi masih dipakai barang aktif, jadi belum bisa diarsipkan.");
    }
    await tx.category.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(tx, actor, archived ? "ARSIPKAN" : "PULIHKAN", "Klasifikasi", { id, label: `${row.code} ${row.name}` });
  });
}

export async function createKind(actor: Actor, categoryId: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(kindCreate, input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const category = await tx.category.findUnique({ where: { id: categoryId } });
      if (!category) throw new AppError("Klasifikasi tidak ditemukan.");
      const row = await tx.itemKind.create({ data: { ...data, categoryId } });
      await audit(tx, actor, "BUAT", "Jenis", { id: row.id, label: `${category.code}-${pad(row.number)} ${row.name}` }, diff({}, data));
    }),
    "number",
    "Nomor jenis ini sudah dipakai di klasifikasi tersebut.",
  );
}

export async function renameKind(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(kindCreate.pick({ name: true }), input);
  await db.$transaction(async (tx) => {
    const before = await tx.itemKind.findUnique({ where: { id }, include: { category: true } });
    if (!before) throw new AppError("Jenis tidak ditemukan.");
    if (before.name === data.name) return;
    await tx.itemKind.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Jenis", { id, label: `${before.category.code}-${pad(before.number)} ${data.name}` }, diff(before, data));
  });
}

export async function createType(actor: Actor, kindId: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(typeCreate, input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const kind = await tx.itemKind.findUnique({ where: { id: kindId }, include: { category: true } });
      if (!kind) throw new AppError("Jenis tidak ditemukan.");
      const row = await tx.itemType.create({ data: { ...data, kindId } });
      await audit(tx, actor, "BUAT", "Tipe", { id: row.id, label: `${classCode({ ...row, kind })} ${row.name}` }, diff({}, data));
    }),
    "number",
    "Nomor tipe ini sudah dipakai di jenis tersebut.",
  );
}

export async function renameType(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "master.kelola");
  const data = parse(typeCreate.pick({ name: true }), input);
  await db.$transaction(async (tx) => {
    const before = await tx.itemType.findUnique({ where: { id }, include: { kind: { include: { category: true } } } });
    if (!before) throw new AppError("Tipe tidak ditemukan.");
    if (before.name === data.name) return;
    await tx.itemType.update({ where: { id }, data });
    await audit(tx, actor, "UBAH", "Tipe", { id, label: `${classCode(before)} ${data.name}` }, diff(before, data));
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
      if (id && !before) throw new AppError("Lokasi tidak ditemukan.");
      const changes = diff(before ?? {}, data);
      if (!Object.keys(changes).length) return;
      if (id && changes.code && (await tx.stockLot.count({ where: { warehouseId: id } }))) {
        const message = "Kode lokasi tidak bisa diubah karena sudah dipakai di kode barang.";
        throw new AppError(message, { code: message });
      }
      const row = id ? await tx.warehouse.update({ where: { id }, data }) : await tx.warehouse.create({ data });
      await audit(tx, actor, id ? "UBAH" : "BUAT", "Lokasi", { id: row.id, label: `${row.code} ${row.name}` }, changes);
    }),
    "code",
    "Kode lokasi ini sudah dipakai.",
  );
}

export async function setWarehouseArchived(actor: Actor, id: number, archived: boolean) {
  assertCan(actor, "master.kelola");
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Warehouse WHERE id = ${id} FOR UPDATE`;
    const row = await tx.warehouse.findUnique({ where: { id } });
    if (!row) throw new AppError("Lokasi tidak ditemukan.");
    if (!!row.archivedAt === archived) return;
    if (archived) await assertNoStock(tx, { warehouseId: id }, "Lokasi");
    await tx.warehouse.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await audit(tx, actor, archived ? "ARSIPKAN" : "PULIHKAN", "Lokasi", { id, label: `${row.code} ${row.name}` });
  });
}

export async function warehouseOptions(actor: Actor) {
  assertCan(actor, "stok.kelola");
  return db.warehouse.findMany({ where: { archivedAt: null }, select: { id: true, name: true }, orderBy: { code: "asc" } });
}
