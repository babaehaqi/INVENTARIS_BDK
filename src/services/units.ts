import { z } from "zod";
import { audit, diff } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError, parse, uniqueOr } from "@/lib/errors";
import { assertCan, type Actor } from "@/lib/permissions";
import { optionalText } from "./fields";
import { WITH_CLASS } from "./items";
import { BORROWED, OWNED } from "./stock";

const editable = z.object({
  label: optionalText("Nama unit", 150),
  serialNumber: optionalText("Nomor seri", 100),
  price: z.string().optional().transform((v) => v?.replace(/[.\s]/g, "") || null).pipe(z.string().regex(/^\d{1,15}$/, "Harga harus berupa angka.").nullable()),
  note: optionalText("Catatan", 500),
});

export async function getUnit(actor: Actor, id: number) {
  assertCan(actor, "stok.lihat");
  return db.stockLot.findFirst({
    where: { id, unitCode: { not: null } },
    include: {
      item: { include: WITH_CLASS },
      warehouse: true,
      receipt: { select: { id: true, number: true, purchaseYear: true } },
      movements: { include: { user: { select: { name: true } } }, orderBy: { id: "desc" } },
      outgoingLots: { where: BORROWED.outgoingLots.some, include: { outgoing: { select: { id: true, number: true } } } },
    },
  });
}

/** ID unit untuk kode yang ditulis lengkap. Kode lama bisa dimiliki dua unit; dalam hal itu pencarian biasa yang dipakai. */
export async function findUnitByCode(actor: Actor, code: string) {
  assertCan(actor, "stok.lihat");
  const select = { id: true } as const;
  const exact = await db.stockLot.findUnique({ where: { unitCode: code.trim() }, select });
  if (exact) return exact.id;
  const old = await db.stockLot.findMany({ where: { oldCode: code.trim() }, select, take: 2 });
  return old.length === 1 ? old[0].id : null;
}

export async function updateUnit(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "barang.kelola");
  const data = parse(editable, input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const before = await tx.stockLot.findUnique({ where: { id } });
      if (!before?.unitCode) throw new AppError("Unit tidak ditemukan.");
      const changes = diff({ ...before, price: before.price?.toFixed(0) ?? null }, data);
      if (!Object.keys(changes).length) return;
      await tx.stockLot.update({ where: { id }, data });
      await audit(tx, actor, "UBAH", "Unit", { id, label: before.unitCode }, changes);
    }),
    "serialNumber",
    "Nomor seri ini sudah terdaftar untuk barang tersebut.",
  );
}

/** Menutup tanda "perlu diperiksa": kode baru dipertahankan, atau kembali ke kode lama yang tertempel. */
export async function resolveUnit(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "barang.kelola");
  const { decision } = parse(z.object({ decision: z.enum(["SESUAI", "KODE_LAMA"]) }), input);
  await uniqueOr(
    db.$transaction(async (tx) => {
      const unit = await tx.stockLot.findUnique({ where: { id } });
      if (!unit?.unitCode || !unit.checkNote) throw new AppError("Unit ini tidak sedang perlu diperiksa.");
      const useOld = decision === "KODE_LAMA";
      if (useOld && !unit.oldCode) throw new AppError("Unit ini tidak memiliki kode lama.");
      const codes = useOld ? { unitCode: unit.oldCode, oldCode: unit.unitCode } : {};
      await tx.stockLot.update({ where: { id }, data: { checkNote: null, ...codes } });
      await audit(tx, actor, "UBAH", "Unit", { id, label: codes.unitCode ?? unit.unitCode }, {
        checkNote: [unit.checkNote, null],
        ...(useOld && { unitCode: [unit.unitCode, unit.oldCode] as [unknown, unknown] }),
      });
    }),
    "decision",
    "Kode lama ini sudah dipakai unit lain.",
  );
}

export async function unitsToCheck(actor: Actor) {
  assertCan(actor, "stok.lihat");
  return db.stockLot.findMany({
    where: { checkNote: { not: null } },
    include: { item: { select: { name: true } } },
    orderBy: { assetNumber: "asc" },
    take: 500,
  });
}

export const LABEL_LIMIT = 500;

/** Unit yang masih dimiliki, untuk dicetak labelnya. */
export async function unitsForLabels(actor: Actor, scope: { itemId?: number; kindId?: number; unitId?: number }) {
  assertCan(actor, "stok.lihat");
  if (!scope.itemId && !scope.kindId && !scope.unitId) return [];
  return db.stockLot.findMany({
    where: {
      id: scope.unitId,
      itemId: scope.itemId,
      item: { type: { kindId: scope.kindId } },
      ...OWNED,
    },
    select: { id: true, unitCode: true, label: true, item: { select: { name: true } } },
    orderBy: { assetNumber: "asc" },
    take: LABEL_LIMIT,
  });
}
