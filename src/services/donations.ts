import { z } from "zod";
import { Condition, type DonationStatus } from "@/generated/prisma/enums";
import { audit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { AppError, parse } from "@/lib/errors";
import { documentNumber, today } from "@/lib/numbering";
import { assertCan, can, type Actor } from "@/lib/permissions";
import { date, optionalDate, optionalText, quantity, text } from "./fields";
import { withUploads, type Uploads } from "./files";

const PAGE_SIZE = 20;
const schema = z.object({
  donorName: text("Nama donatur", 150),
  donorPhone: optionalText("Nomor telepon", 30),
  arrivedAt: date("Tanggal diterima").refine((d) => d <= today(), "Tanggal diterima tidak boleh di masa depan."),
  note: optionalText("Keterangan", 1000),
  lines: z
    .array(
      z.object({
        name: text("Nama barang", 150),
        quantity,
        unit: text("Satuan", 30),
        condition: z.enum(Condition, { error: "Pilih kondisi." }),
        expiresAt: optionalDate("Tanggal kedaluwarsa"),
      }),
    )
    .min(1, "Tambahkan minimal satu barang.")
    .max(50, "Maksimal 50 barang per donasi."),
});

export async function lockDonation(tx: Tx, id: number) {
  await tx.$queryRaw`SELECT id FROM Donation WHERE id = ${id} FOR UPDATE`;
  const donation = await tx.donation.findUnique({ where: { id } });
  if (!donation) throw new AppError("Donasi tidak ditemukan.");
  return donation;
}

export const canEditDonation = (actor: Actor, d: { createdById: number; status: DonationStatus }) =>
  can(actor, "donasi.input") && d.createdById === actor.id && (d.status === "MENUNGGU" || d.status === "DITOLAK");

export async function createDonation(actor: Actor, input: unknown, uploads: Uploads = {}) {
  assertCan(actor, "donasi.input");
  const { lines, ...data } = parse(schema, input);
  return withUploads(uploads, (files) =>
    db.$transaction(async (tx) => {
      const number = await documentNumber(tx, "DN");
      const row = await tx.donation.create({
        data: { ...data, number, createdById: actor.id, lines: { create: lines }, attachments: { create: files } },
      });
      await audit(tx, actor, "BUAT", "Donasi", { id: row.id, label: `${number} dari ${row.donorName}` });
      return row;
    }),
  );
}

/** Hanya penginputnya, dan hanya sebelum disetujui. Donasi yang ditolak kembali menunggu verifikasi. */
export async function updateDonation(actor: Actor, id: number, input: unknown, uploads: Uploads = {}) {
  assertCan(actor, "donasi.input");
  const { lines, ...data } = parse(schema, input);
  await withUploads(uploads, (files) =>
    db.$transaction(async (tx) => {
      const before = await lockDonation(tx, id);
      if (!canEditDonation(actor, before)) throw new AppError("Donasi ini tidak bisa Anda ubah.");
      await tx.donationLine.deleteMany({ where: { donationId: id } });
      await tx.donation.update({
        where: { id },
        data: {
          ...data,
          status: "MENUNGGU",
          rejectReason: null,
          verifiedById: null,
          verifiedAt: null,
          version: { increment: 1 },
          lines: { create: lines },
          attachments: { create: files },
        },
      });
      await audit(tx, actor, "UBAH", "Donasi", { id, label: `${before.number} dari ${data.donorName}` });
    }),
  );
}

export async function verifyDonation(actor: Actor, id: number, input: unknown) {
  assertCan(actor, "donasi.verifikasi");
  const data = parse(
    z.object({ decision: z.enum(["SETUJUI", "TOLAK"]), version: z.coerce.number().int(), reason: optionalText("Alasan", 500) }),
    input,
  );
  const reject = data.decision === "TOLAK";
  if (reject && !data.reason) throw new AppError("Tulis alasan penolakan.", { reason: "Tulis alasan agar penginput tahu yang perlu diperbaiki." });
  await db.$transaction(async (tx) => {
    const before = await lockDonation(tx, id);
    if (before.status !== "MENUNGGU") throw new AppError("Donasi ini sudah diverifikasi.");
    if (before.version !== data.version) throw new AppError("Isi donasi baru saja berubah. Muat ulang halaman lalu periksa lagi.");
    if (before.createdById === actor.id) throw new AppError("Donasi yang Anda input harus diverifikasi orang lain.");
    await tx.donation.update({
      where: { id },
      data: { status: reject ? "DITOLAK" : "DISETUJUI", rejectReason: reject ? data.reason : null, verifiedById: actor.id, verifiedAt: new Date() },
    });
    await audit(tx, actor, data.decision, "Donasi", { id, label: `${before.number} dari ${before.donorName}` });
  });
}

/** Donasi selesai setelah setiap barangnya masuk gudang atau dinyatakan tidak diterima. */
export async function finishDonationIfDone(tx: Tx, donationId: number) {
  const open = await tx.donationLine.count({ where: { donationId, declinedReason: null, receipt: { is: null } } });
  if (!open) await tx.donation.update({ where: { id: donationId }, data: { status: "SELESAI" } });
}

export async function declineLine(actor: Actor, lineId: number, input: unknown) {
  assertCan(actor, "stok.kelola");
  const { reason } = parse(z.object({ reason: text("Alasan", 500) }), input);
  const found = await db.donationLine.findUnique({ where: { id: lineId } });
  if (!found) throw new AppError("Barang donasi tidak ditemukan.");
  await db.$transaction(async (tx) => {
    const donation = await lockDonation(tx, found.donationId);
    const line = await tx.donationLine.findUnique({ where: { id: lineId }, include: { receipt: true } });
    if (!line || donation.status !== "DISETUJUI" || line.receipt || line.declinedReason) {
      throw new AppError("Barang donasi ini sudah diproses atau belum disetujui.");
    }
    await tx.donationLine.update({ where: { id: lineId }, data: { declinedReason: reason } });
    await finishDonationIfDone(tx, donation.id);
    await audit(tx, actor, "TIDAK_DITERIMA", "Donasi", { id: donation.id, label: `${line.name} (${donation.number})` });
  });
}

const nearestExpiry = (d: { lines: { expiresAt: Date | null }[] }) =>
  Math.min(...d.lines.map((l) => l.expiresAt?.getTime() ?? Infinity));

export async function listDonations(actor: Actor, status?: DonationStatus, pageInput = 1) {
  const all = can(actor, "donasi.lihatSemua");
  if (!all) assertCan(actor, "donasi.input");
  const where = { status, ...(!all && { createdById: actor.id }) };
  const total = await db.donation.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, pageInput), pages);
  const query = { where, include: { lines: true, createdBy: { select: { name: true } } }, orderBy: { id: "desc" } } as const;
  if (status === "MENUNGGU") {
    // Antrean diurutkan dari yang paling cepat kedaluwarsa, lalu yang paling lama menunggu.
    const rows = (await db.donation.findMany(query)).sort((a, b) => {
      const [x, y] = [nearestExpiry(a), nearestExpiry(b)];
      return x === y ? a.id - b.id : x - y;
    });
    return { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages };
  }
  return { rows: await db.donation.findMany({ ...query, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }), total, page, pages };
}

export async function getDonation(actor: Actor, id: number) {
  const donation = await db.donation.findUnique({
    where: { id },
    include: {
      lines: { include: { receipt: { select: { id: true, number: true, quantity: true } } }, orderBy: { id: "asc" } },
      attachments: { orderBy: { id: "asc" } },
      createdBy: { select: { name: true } },
      verifiedBy: { select: { name: true } },
    },
  });
  if (!donation) return null;
  return can(actor, "donasi.lihatSemua") || (can(actor, "donasi.input") && donation.createdById === actor.id) ? donation : null;
}
