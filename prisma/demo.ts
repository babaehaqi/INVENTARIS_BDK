import "dotenv/config";
import { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { ROLE_LABEL } from "@/lib/permissions";
import { login, logout } from "@/services/auth";

/** Akun contoh untuk mencoba aplikasi di komputer sendiri. Jangan dipakai saat online. */
async function main() {
  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error("Isi DEMO_PASSWORD di .env.");
  if (!["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL ?? "").hostname)) {
    throw new Error("Akun contoh hanya boleh dibuat di database lokal.");
  }
  const passwordHash = await hashPassword(password);
  for (const role of Object.values(Role).filter((r) => r !== "ADMIN")) {
    const email = `${role.toLowerCase().replace("kantor_", "")}@contoh.local`;
    await db.user.upsert({
      where: { email },
      // Menjalankan ulang mengembalikan kata sandi akun contoh ke DEMO_PASSWORD.
      update: { passwordHash, mustChangePassword: false, failedLogins: 0, lockedUntil: null },
      create: { name: `Contoh ${ROLE_LABEL[role]}`, email, role, passwordHash, mustChangePassword: false },
    });
    const ok = await login(email, password).then(({ token }) => logout(token).then(() => true), () => false);
    console.log(`${ok ? "bisa masuk" : "GAGAL masuk"}  ${email}  (${ROLE_LABEL[role]})`);
  }
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
