import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Boleh kosong saat "prisma generate"; perintah migrasi tetap membutuhkannya.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
