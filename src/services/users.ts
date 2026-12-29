import { z } from "zod";
import { Role } from "@/generated/prisma/enums";
import { audit, diff } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse, uniqueOr } from "@/lib/errors";
import { hashPassword, temporaryPassword } from "@/lib/password";
import { assertCan, type Actor } from "@/lib/permissions";
import { checkbox, text } from "./fields";

const schema = z.object({
  name: text("Nama", 100),
  email: z.string().trim().toLowerCase().max(190).pipe(z.email("Email tidak valid.")),
  role: z.enum(Role, { error: "Pilih peran." }),
});
const EMAIL_USED = "Email ini sudah dipakai akun lain.";

export async function listUsers(actor: Actor) {
  assertCan(actor, "pengguna.kelola");
  return db.user.findMany({
    omit: { passwordHash: true },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}

export async function getUser(actor: Actor, id: number) {
  assertCan(actor, "pengguna.kelola");
  return db.user.findUnique({ where: { id }, omit: { passwordHash: true } });
}

/** Mengembalikan kata sandi sementara; hanya bisa dilihat sekali. */
export async function createUser(actor: Actor, input: unknown) {
  assertCan(actor, "pengguna.kelola");
  const data = parse(schema, input);
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { ...data, passwordHash } });
      await audit(tx, actor, "BUAT", "Pengguna", { id: user.id, label: user.name }, diff({}, data));
    }),
    "email",
    EMAIL_USED,
  );
  return password;
}

export async function updateUser(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "pengguna.kelola");
  const data = parse(schema.extend({ active: checkbox }), input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id } });
      if (!before) throw new AppError("Pengguna tidak ditemukan.");
      // Menjamin selalu ada admin aktif: admin tidak bisa mencabut aksesnya sendiri.
      if (id === actor.id && (!data.active || data.role !== before.role)) {
        throw new AppError("Anda tidak bisa menonaktifkan atau mengubah peran akun sendiri.");
      }
      const changes = diff(before, data);
      if (!Object.keys(changes).length) return;
      await tx.user.update({ where: { id }, data });
      if (!data.active) await tx.session.deleteMany({ where: { userId: id } });
      await audit(tx, actor, "UBAH", "Pengguna", { id, label: data.name }, changes);
    }),
    "email",
    EMAIL_USED,
  );
}

export async function resetPassword(actor: Actor, id: number) {
  assertCan(actor, "pengguna.kelola");
  if (id === actor.id) throw new AppError("Gunakan menu Ganti kata sandi untuk akun sendiri.");
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) throw new AppError("Pengguna tidak ditemukan.");
    await tx.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true, failedLogins: 0, lockedUntil: null },
    });
    await tx.session.deleteMany({ where: { userId: id } });
    await audit(tx, actor, "RESET_SANDI", "Pengguna", { id, label: user.name });
  });
  return password;
}
