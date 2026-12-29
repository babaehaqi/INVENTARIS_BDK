import type { Prisma } from "@/generated/prisma/client";
import type { Allocation, MovementType } from "@/generated/prisma/enums";
import { db, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { today } from "@/lib/numbering";
import { assertCan, type Actor } from "@/lib/permissions";

type Client = Tx | typeof db;
type Scope = { itemId?: number | { in: number[] }; warehouseId?: number };

/** Semua perubahan stok sebuah barang antre pada kunci ini. Panggil sebelum membaca stok. */
export async function lockItem(tx: Tx, id: number) {
  await tx.$queryRaw`SELECT id FROM Item WHERE id = ${id} FOR UPDATE`;
}

/** Stok yang boleh dipakai: ada di lokasi yayasan, kondisi baik, belum kedaluwarsa. */
export const usable = (): Prisma.StockLotWhereInput => ({
  onHand: { gt: 0 },
  condition: "BAIK",
  OR: [{ expiresAt: null }, { expiresAt: { gte: today() } }],
});

/** Unit aset yang masih milik yayasan: ada di lokasi atau sedang dipinjam. */
const ON_LOAN = { outgoing: { status: "DIPINJAM" }, returnedGood: 0, returnedDamaged: 0, lost: 0 } satisfies Prisma.OutgoingLotWhereInput;
export const BORROWED = { unitCode: { not: null }, outgoingLots: { some: ON_LOAN } } satisfies Prisma.StockLotWhereInput;
export const OWNED = { unitCode: { not: null }, OR: [{ onHand: { gt: 0 } }, { outgoingLots: { some: ON_LOAN } }] } satisfies Prisma.StockLotWhereInput;

export type StockGroup = { itemId: number; warehouseId: number; allocation: Allocation; usable: number; reserved: number; available: number };

/** Ketersediaan per barang, lokasi, dan peruntukan; sudah dikurangi permintaan yang disetujui. */
export async function availability(client: Client, scope: Scope = {}): Promise<StockGroup[]> {
  const by = ["itemId", "warehouseId", "allocation"] as const;
  const lots = await client.stockLot.groupBy({ by: [...by], where: { ...scope, ...usable() }, _sum: { onHand: true } });
  const reserved = await client.outgoing.groupBy({ by: [...by], where: { ...scope, status: "DISETUJUI" }, _sum: { quantity: true } });
  return lots.map(({ itemId, warehouseId, allocation, _sum }) => {
    const held = reserved.find((r) => r.itemId === itemId && r.warehouseId === warehouseId && r.allocation === allocation);
    const total = _sum.onHand ?? 0;
    const kept = held?._sum.quantity ?? 0;
    return { itemId, warehouseId, allocation, usable: total, reserved: kept, available: Math.max(0, total - kept) };
  });
}

/** Jumlah yang belum kembali dari satu baris pinjaman. */
export const outstanding = (l: { quantity: number; returnedGood: number; returnedDamaged: number; lost: number }) =>
  l.quantity - l.returnedGood - l.returnedDamaged - l.lost;

async function borrowed(client: Client, scope: Scope) {
  const { _sum } = await client.outgoingLot.aggregate({
    where: { outgoing: { ...scope, status: "DIPINJAM" } },
    _sum: { quantity: true, returnedGood: true, returnedDamaged: true, lost: true },
  });
  return (_sum.quantity ?? 0) - (_sum.returnedGood ?? 0) - (_sum.returnedDamaged ?? 0) - (_sum.lost ?? 0);
}

export async function assertNoStock(tx: Tx, scope: Scope, label: string) {
  const lots = await tx.stockLot.count({ where: { ...scope, onHand: { gt: 0 } } });
  const open = await tx.outgoing.count({ where: { ...scope, status: { in: ["DIAJUKAN", "DISETUJUI", "DIPINJAM"] } } });
  if (lots || open) throw new AppError(`${label} masih memiliki stok atau transaksi berjalan, jadi belum bisa diarsipkan.`);
}

/** Satu-satunya jalan mengubah onHand: stok dan buku besarnya selalu berubah bersama. */
export async function move(
  tx: Tx,
  actor: Actor,
  lot: { id: number; itemId: number },
  type: MovementType,
  quantity: number,
  reason: string,
  outgoingId?: number,
) {
  const { onHand } = await tx.stockLot.update({ where: { id: lot.id }, data: { onHand: { increment: quantity } } });
  if (onHand < 0) throw new AppError("Stok tidak mencukupi. Muat ulang halaman untuk melihat jumlah terbaru.");
  await tx.stockMovement.create({
    data: { type, itemId: lot.itemId, lotId: lot.id, quantity, balance: onHand, reason: reason.slice(0, 300), outgoingId, userId: actor.id },
  });
}

/** Ringkasan untuk semua peran: hanya angka, tanpa rincian lokasi. */
export async function stockSummary(actor: Actor, itemId: number) {
  assertCan(actor, "barang.lihat");
  const [groups, onHand, out] = await Promise.all([
    availability(db, { itemId }),
    db.stockLot.aggregate({ where: { itemId }, _sum: { onHand: true } }),
    borrowed(db, { itemId }),
  ]);
  const physical = onHand._sum.onHand ?? 0;
  const usableTotal = groups.reduce((n, g) => n + g.usable, 0);
  const available = groups.reduce((n, g) => n + g.available, 0);
  return { total: physical + out, borrowed: out, available, reserved: usableTotal - available, unusable: physical - usableTotal };
}

export async function stockDetail(actor: Actor, itemId: number) {
  assertCan(actor, "stok.lihat");
  const [lots, movements] = await Promise.all([
    db.stockLot.findMany({
      where: { itemId, OR: [{ onHand: { gt: 0 } }, { outgoingLots: { some: { outgoing: { status: "DIPINJAM" } } } }] },
      include: {
        warehouse: { select: { name: true } },
        receipt: { select: { id: true, number: true } },
        outgoingLots: { where: { outgoing: { status: "DIPINJAM" } }, include: { outgoing: { select: { id: true, number: true } } } },
      },
      orderBy: [{ warehouseId: "asc" }, { id: "asc" }],
      take: 200,
    }),
    db.stockMovement.findMany({
      where: { itemId },
      include: { user: { select: { name: true } }, lot: { select: { id: true, unitCode: true, warehouse: { select: { name: true } } } } },
      orderBy: { id: "desc" },
      take: 50,
    }),
  ]);
  // Pinjaman yang masih berjalan bisa saja sudah mengembalikan sebagian unitnya.
  const current = lots
    .map((lot) => ({ ...lot, outgoingLots: lot.outgoingLots.filter((o) => outstanding(o) > 0) }))
    .filter((lot) => lot.onHand > 0 || lot.outgoingLots.length);
  // Unit yang sudah tidak ada di yayasan; datanya tetap bisa dibuka.
  const gone = await db.stockLot.findMany({
    where: { itemId, unitCode: { not: null }, NOT: OWNED },
    select: { id: true, unitCode: true, label: true },
    orderBy: { assetNumber: "asc" },
  });
  return { lots: current, movements, gone };
}

/** Sumber stok yang masih bisa diminta, untuk formulir pengeluaran dan peminjaman. */
export async function stockSources(actor: Actor) {
  assertCan(actor, "stok.kelola");
  const groups = (await availability(db)).filter((g) => g.available > 0);
  const [items, warehouses] = await Promise.all([
    db.item.findMany({
      where: { id: { in: groups.map((g) => g.itemId) }, archivedAt: null },
      select: { id: true, name: true, unit: true, type: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    db.warehouse.findMany({ select: { id: true, name: true } }),
  ]);
  return items.map((item) => ({
    ...item,
    sources: groups
      .filter((g) => g.itemId === item.id)
      .map((g) => ({
        warehouseId: g.warehouseId,
        allocation: g.allocation,
        available: g.available,
        warehouse: warehouses.find((w) => w.id === g.warehouseId)?.name ?? "",
      })),
  }));
}

export async function expiringLots(actor: Actor, days = 30) {
  assertCan(actor, "stok.lihat");
  return db.stockLot.findMany({
    where: { onHand: { gt: 0 }, expiresAt: { lte: new Date(today().getTime() + days * 86_400_000) } },
    include: { item: { select: { id: true, name: true, unit: true } }, warehouse: { select: { name: true } } },
    orderBy: { expiresAt: "asc" },
    take: 8,
  });
}
