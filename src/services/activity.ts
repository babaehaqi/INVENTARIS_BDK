import { db } from "@/lib/db";
import type { Entity } from "@/lib/audit";
import { assertCan, can, type Actor } from "@/lib/permissions";
import { BORROWED, OWNED } from "./stock";

const PAGE_SIZE = 30;
const withUser = { user: { select: { name: true } } } as const;

/** Riwayat akun pengguna hanya untuk admin. */
const visibleTo = (actor: Actor) => (can(actor, "pengguna.kelola") ? {} : { entity: { not: "Pengguna" } });

export async function listActivity(actor: Actor, pageInput = 1) {
  assertCan(actor, "aktivitas.lihat");
  const where = visibleTo(actor);
  const total = await db.activityLog.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, pageInput), pages);
  const logs = await db.activityLog.findMany({
    where,
    include: withUser,
    orderBy: { id: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { logs, page, pages, total };
}

export async function entityHistory(actor: Actor, entity: Entity, entityId: number) {
  assertCan(actor, "aktivitas.lihat");
  return db.activityLog.findMany({ where: { entity, entityId }, include: withUser, orderBy: { id: "desc" }, take: 50 });
}

export async function dashboard(actor: Actor) {
  const active = { archivedAt: null };
  const [assets, borrowed, consumables, rows, items, recent] = await Promise.all([
    db.stockLot.count({ where: OWNED }),
    db.stockLot.count({ where: BORROWED }),
    db.item.count({ where: { ...active, tracking: "HABIS_PAKAI" } }),
    db.category.findMany({ where: active, select: { id: true, code: true, name: true }, orderBy: { code: "asc" } }),
    db.item.findMany({ select: { type: { select: { kind: { select: { categoryId: true } } } }, _count: { select: { lots: { where: OWNED } } } } }),
    can(actor, "aktivitas.lihat")
      ? db.activityLog.findMany({
          where: { ...visibleTo(actor), action: { not: "MASUK" } },
          include: withUser,
          orderBy: { id: "desc" },
          take: 6,
        })
      : null,
  ]);
  const categories = rows.map((c) => ({ ...c, units: items.reduce((n, i) => n + (i.type.kind.categoryId === c.id ? i._count.lots : 0), 0) }));
  return { assets, borrowed, consumables, categories, recent };
}
