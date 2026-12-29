import "dotenv/config";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const CATEGORIES = ["Tanah", "Bangunan", "Kendaraan", "Kantor", "Logistik", "Multimedia"];

/** Aman dijalankan ulang: data yang sudah ada tidak ditimpa. */
async function main() {
  if (!(await db.user.count())) {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (!email || !password) throw new Error("Isi SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD di .env.");
    await db.user.create({
      data: { name: "Admin", email, role: "ADMIN", passwordHash: await hashPassword(password) },
    });
    console.log(`Akun admin dibuat: ${email}`);
  }
  if (!(await db.category.count())) {
    for (const [i, name] of CATEGORIES.entries()) {
      await db.category.create({
        data: { code: String.fromCharCode(65 + i), name, types: { create: { number: 1, name: "Umum" } } },
      });
    }
  }
  if (!(await db.warehouse.count())) {
    await db.warehouse.createMany({ data: [1, 2, 3].map((n) => ({ code: `G${n}`, name: `Gudang ${n}` })) });
  }
  console.log("Data awal siap.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
