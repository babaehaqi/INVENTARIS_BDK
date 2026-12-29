import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { Actor } from "@/lib/permissions";

export const SESSION_DAYS = 7;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const DUMMY_HASH = hashPassword("bukan-akun-sungguhan");

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function login(emailInput: unknown, passwordInput: unknown) {
  const email = String(emailInput ?? "").trim().toLowerCase();
  const password = String(passwordInput ?? "").slice(0, 200);
  const wrong = new AppError("Email atau kata sandi salah. Setelah 5 kali gagal, akun terkunci 15 menit.");

  const user = await db.user.findUnique({ where: { email } });
  // Tetap menghitung hash agar waktu respons tidak membocorkan email yang terdaftar.
  const valid = await verifyPassword(password, user?.passwordHash ?? (await DUMMY_HASH));
  if (!user || !user.active) throw wrong;
  if (user.lockedUntil && user.lockedUntil > new Date()) throw wrong;

  if (!valid) {
    const { failedLogins } = await db.user.update({
      where: { id: user.id },
      data: { failedLogins: { increment: 1 } },
    });
    if (failedLogins >= MAX_FAILURES) {
      await db.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) },
      });
    }
    throw wrong;
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    await tx.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await tx.session.create({ data: { tokenHash: digest(token), userId: user.id, expiresAt } });
    await audit(tx, user, "MASUK", "Pengguna", { id: user.id, label: user.name });
  });
  return { token, expiresAt };
}

export async function userFromToken(token: string) {
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    include: {
      user: { select: { id: true, name: true, email: true, role: true, active: true, mustChangePassword: true } },
    },
  });
  if (!session || session.expiresAt < new Date() || !session.user.active) return null;
  return session.user;
}

export async function logout(token: string) {
  await db.session.deleteMany({ where: { tokenHash: digest(token) } });
}

const passwordSchema = z
  .object({
    current: z.string().max(200),
    password: z.string().min(10, "Kata sandi baru minimal 10 karakter.").max(200, "Kata sandi terlalu panjang."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Ulangi kata sandi yang sama." })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "Gunakan kata sandi yang berbeda." });

export async function changePassword(actor: Actor, input: unknown, currentToken: string) {
  const data = parse(passwordSchema, input);
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (!(await verifyPassword(data.current, user.passwordHash))) {
    throw new AppError("Kata sandi saat ini salah.", { current: "Kata sandi saat ini salah." });
  }
  const passwordHash = await hashPassword(data.password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.id }, data: { passwordHash, mustChangePassword: false } });
    await tx.session.deleteMany({ where: { userId: actor.id, tokenHash: { not: digest(currentToken) } } });
    await audit(tx, actor, "GANTI_SANDI", "Pengguna", { id: actor.id, label: user.name });
  });
}
