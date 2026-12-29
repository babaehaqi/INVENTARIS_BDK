import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { can, type Actor } from "@/lib/permissions";
import { listActivity } from "@/services/activity";
import { changePassword, login, userFromToken } from "@/services/auth";
import { createItem, getItem, listItems, setItemArchived, updateItem } from "@/services/items";
import { createCategory, createType, listCategories, saveWarehouse, setCategoryArchived } from "@/services/master";
import { createUser, listUsers, resetPassword, updateUser } from "@/services/users";

const actors = {} as Record<Role, Actor>;
let typeId: number;
let categoryId: number;
let hash: string;
const PASSWORD = "sandi-uji-lokal";
const item = (over = {}) => ({
  name: "Mobil", tracking: "ASET", unit: "unit", minStock: "0", typeId: String(typeId), entryYear: "2026", ...over,
});

beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  const [{ name }] = await db.$queryRaw<{ name: string }[]>`SELECT DATABASE() AS name`;
  if (!name.endsWith("_test")) throw new Error("Tes hanya boleh berjalan di database uji.");
  await db.activityLog.deleteMany();
  await db.item.deleteMany();
  await db.itemSequence.deleteMany();
  await db.itemType.deleteMany();
  await db.category.deleteMany();
  await db.warehouse.deleteMany();
  await db.user.deleteMany();
  for (const role of Object.values(Role)) {
    actors[role] = await db.user.create({
      data: { name: role, email: `${role.toLowerCase()}@uji.test`, role, passwordHash: hash, mustChangePassword: false },
    });
  }
  const c = await db.category.create({
    data: { code: "C", name: "Kendaraan", types: { create: { number: 1, name: "Umum" } } },
    include: { types: true },
  });
  categoryId = c.id;
  typeId = c.types[0].id;
});
afterAll(() => db.$disconnect());

describe("hak akses", () => {
  it("hanya Inventaris dan Sekretariat yang mengubah data inventaris", async () => {
    for (const role of Object.values(Role)) {
      const allowed = role === "INVENTARIS" || role === "SEKRETARIAT";
      const tries = [
        () => createItem(actors[role], item()),
        () => saveWarehouse(actors[role], null, { code: `G-${role.slice(0, 6).replace("_", "")}`, name: "G" }),
        () => createType(actors[role], categoryId, { number: role === "INVENTARIS" ? "8" : "9", name: "T" }),
      ];
      for (const run of tries) {
        if (allowed) await run();
        else await expect(run(), role).rejects.toThrow("tidak memiliki hak");
      }
    }
    expect(await db.item.count()).toBe(2);
  });

  it("hanya admin yang mengelola pengguna", async () => {
    for (const role of Object.values(Role).filter((r) => r !== "ADMIN")) {
      await expect(listUsers(actors[role])).rejects.toThrow();
      await expect(createUser(actors[role], { name: "x", email: "x@x.id", role: "ADMIN" })).rejects.toThrow();
      await expect(resetPassword(actors[role], actors.ADMIN.id)).rejects.toThrow();
    }
  });

  it("relawan dan cabang melihat barang, bukan log atau data master", async () => {
    for (const role of ["RELAWAN", "KANTOR_CABANG"] as const) {
      await expect(listItems(actors[role], {})).resolves.toBeTruthy();
      await expect(listActivity(actors[role])).rejects.toThrow();
      await expect(listCategories(actors[role])).rejects.toThrow();
      expect(can(actors[role], "barang.kelola")).toBe(false);
    }
  });
});

describe("barang", () => {
  it("memberi kode unik walau disimpan bersamaan", async () => {
    const made = await Promise.all(Array.from({ length: 8 }, () => createItem(actors.INVENTARIS, item())));
    expect(made.map((m) => m.code).sort()).toEqual(Array.from({ length: 8 }, (_, i) => `C1-2026-00${i + 1}`));
  });

  it("mencatat nilai lama dan baru, dengan waktu yang benar", async () => {
    const made = await createItem(actors.INVENTARIS, item());
    await updateItem(actors.SEKRETARIAT, made.id, item({ name: "Mobil dinas" }));
    await updateItem(actors.SEKRETARIAT, made.id, item({ name: "Mobil dinas" }));
    const logs = await db.activityLog.findMany({ where: { entity: "Barang" }, orderBy: { id: "asc" } });
    expect(logs.map((l) => l.action)).toEqual(["BUAT", "UBAH"]);
    expect(logs[1]).toMatchObject({ userId: actors.SEKRETARIAT.id, changes: { name: ["Mobil", "Mobil dinas"] } });
    expect(Math.abs(Date.now() - logs[1].createdAt.getTime())).toBeLessThan(60_000);
    expect((await db.item.findUniqueOrThrow({ where: { id: made.id } })).code).toBe(made.code);
  });

  it("mengarsipkan tanpa menghapus dan menyembunyikannya dari peran lain", async () => {
    const made = await createItem(actors.INVENTARIS, item());
    await setItemArchived(actors.INVENTARIS, made.id, true);
    expect(await getItem(actors.RELAWAN, made.id)).toBeNull();
    expect((await listItems(actors.RELAWAN, { archived: true })).total).toBe(0);
    expect((await listItems(actors.INVENTARIS, { archived: true })).total).toBe(1);
    await expect(updateItem(actors.INVENTARIS, made.id, item())).rejects.toThrow("Pulihkan");
    await setItemArchived(actors.INVENTARIS, made.id, false);
    expect(await getItem(actors.RELAWAN, made.id)).not.toBeNull();
  });

  it("menolak isian tidak valid", async () => {
    await expect(createItem(actors.INVENTARIS, item({ name: " ", minStock: "-1" }))).rejects.toMatchObject({
      fields: { name: expect.any(String), minStock: expect.any(String) },
    });
  });
});

describe("kategori", () => {
  it("menolak kode kembar dan pengarsipan saat masih dipakai", async () => {
    await expect(createCategory(actors.INVENTARIS, { code: "c", name: "Lain" })).rejects.toMatchObject({
      fields: { code: expect.any(String) },
    });
    const made = await createItem(actors.INVENTARIS, item());
    await expect(setCategoryArchived(actors.INVENTARIS, categoryId, true)).rejects.toThrow("masih dipakai");
    await setItemArchived(actors.INVENTARIS, made.id, true);
    await setCategoryArchived(actors.INVENTARIS, categoryId, true);
    await expect(createItem(actors.INVENTARIS, item())).rejects.toThrow("diarsipkan");
    await expect(setItemArchived(actors.INVENTARIS, made.id, false)).rejects.toThrow("kategorinya");
  });
});

describe("akun", () => {
  it("mengunci akun setelah lima kali gagal", async () => {
    const { email } = await db.user.findUniqueOrThrow({ where: { id: actors.RELAWAN.id } });
    for (let i = 0; i < 5; i++) await expect(login(email, "salah")).rejects.toThrow("salah");
    await expect(login(email, PASSWORD)).rejects.toThrow("salah");
    await db.user.update({ where: { email }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await expect(login(email, PASSWORD)).resolves.toHaveProperty("token");
  });

  it("menonaktifkan atau mereset akun langsung memutus sesinya", async () => {
    const a = await login("relawan@uji.test", PASSWORD);
    expect(await userFromToken(a.token)).toMatchObject({ role: "RELAWAN" });
    await updateUser(actors.ADMIN, actors.RELAWAN.id, { name: "R", email: "relawan@uji.test", role: "RELAWAN" });
    expect(await userFromToken(a.token)).toBeNull();
    await expect(login("relawan@uji.test", PASSWORD)).rejects.toThrow();

    const b = await login("bendahara@uji.test", PASSWORD);
    const temp = await resetPassword(actors.ADMIN, actors.BENDAHARA.id);
    expect(await userFromToken(b.token)).toBeNull();
    const c = await login("bendahara@uji.test", temp);
    expect(await userFromToken(c.token)).toMatchObject({ mustChangePassword: true });
    await changePassword(actors.BENDAHARA, { current: temp, password: "sandi-baru-uji", confirm: "sandi-baru-uji" }, c.token);
    expect(await userFromToken(c.token)).toMatchObject({ mustChangePassword: false });
  });

  it("mencegah admin mencabut aksesnya sendiri dan email kembar", async () => {
    await expect(updateUser(actors.ADMIN, actors.ADMIN.id, { name: "A", email: "admin@uji.test", role: "ADMIN" })).rejects.toThrow("akun sendiri");
    await expect(createUser(actors.ADMIN, { name: "A", email: "ADMIN@uji.test", role: "RELAWAN" })).rejects.toMatchObject({
      fields: { email: expect.any(String) },
    });
  });
});
