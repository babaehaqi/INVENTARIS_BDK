import { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { Actor } from "@/lib/permissions";

export const PASSWORD = "sandi-uji-lokal";
const hash = hashPassword(PASSWORD);

/** Klasifikasi dengan satu jenis dan satu tipe. */
export async function seedClass(code: string, name: string) {
  const c = await db.category.create({
    data: { code, name, kinds: { create: { number: 1, name: "Umum", types: { create: { number: 1, name: "Umum" } } } } },
    include: { kinds: { include: { types: true } } },
  });
  return { categoryId: c.id, kindId: c.kinds[0].id, typeId: c.kinds[0].types[0].id };
}

/** Mengosongkan database uji lalu membuat satu akun per peran. */
export async function reset() {
  const [{ name }] = await db.$queryRaw<{ name: string }[]>`SELECT DATABASE() AS name`;
  if (!name.endsWith("_test")) throw new Error("Tes hanya boleh berjalan di database uji.");
  await db.activityLog.deleteMany();
  await db.attachment.deleteMany();
  await db.stockMovement.deleteMany();
  await db.outgoingLot.deleteMany();
  await db.outgoing.deleteMany();
  await db.stockLot.deleteMany();
  await db.receipt.deleteMany();
  await db.donation.deleteMany();
  await db.item.deleteMany();
  await db.itemSequence.deleteMany();
  await db.itemType.deleteMany();
  await db.itemKind.deleteMany();
  await db.category.deleteMany();
  await db.warehouse.deleteMany();
  await db.user.deleteMany();
  const actors = {} as Record<Role, Actor>;
  for (const role of Object.values(Role)) {
    actors[role] = await db.user.create({
      data: { name: role, email: `${role.toLowerCase()}@uji.test`, role, passwordHash: await hash, mustChangePassword: false },
    });
  }
  return actors;
}
