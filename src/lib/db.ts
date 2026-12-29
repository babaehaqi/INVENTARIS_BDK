import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

function createClient() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL belum diisi. Salin .env.example menjadi .env.");
  const url = new URL(raw);
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.slice(1),
      connectionLimit: 10,
      allowPublicKeyRetrieval: local,
    }),
  });
}

const store = globalThis as unknown as { prisma?: PrismaClient };
export const db = store.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") store.prisma = db;

export type Tx = Prisma.TransactionClient;
