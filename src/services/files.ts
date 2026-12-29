import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AttachmentKind } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Actor } from "@/lib/permissions";

const MAX_SIZE = 5 * 1024 * 1024;
const dir = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "storage/uploads");

/** Jenis ditentukan dari isi file, bukan dari nama atau klaim browser. */
function sniff(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { ext: "jpg", mime: "image/jpeg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (b.toString("latin1", 0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  return null;
}

export type Uploads = { foto?: unknown; struk?: unknown };

/** Menyimpan file, menjalankan pekerjaan, dan membersihkan file jika pekerjaan gagal. */
export async function withUploads<T>(
  uploads: Uploads,
  work: (files: { kind: AttachmentKind; file: string; mime: string }[]) => Promise<T>,
): Promise<T> {
  const ready: { kind: AttachmentKind; file: string; mime: string; bytes: Buffer }[] = [];
  for (const [field, kind] of [["foto", "FOTO"], ["struk", "STRUK"]] as const) {
    const upload = uploads[field];
    if (!(upload instanceof File) || !upload.size) continue;
    if (upload.size > MAX_SIZE) throw new AppError("Ukuran file maksimal 5 MB.", { [field]: "Ukuran file maksimal 5 MB." });
    const bytes = Buffer.from(await upload.arrayBuffer());
    const type = sniff(bytes);
    if (!type || (kind === "FOTO" && type.ext === "pdf")) {
      const message = kind === "FOTO" ? "Gunakan foto JPG, PNG, atau WebP." : "Gunakan file JPG, PNG, WebP, atau PDF.";
      throw new AppError(message, { [field]: message });
    }
    ready.push({ kind, file: `${randomUUID()}.${type.ext}`, mime: type.mime, bytes });
  }
  const saved: string[] = [];
  try {
    if (ready.length) await mkdir(dir(), { recursive: true });
    for (const { file, bytes } of ready) {
      saved.push(file);
      await writeFile(path.join(dir(), file), bytes, { flag: "wx" });
    }
    return await work(ready.map(({ kind, file, mime }) => ({ kind, file, mime })));
  } catch (e) {
    await Promise.allSettled(saved.map((file) => unlink(path.join(dir(), file))));
    throw e;
  }
}

export async function openAttachment(actor: Actor, id: number) {
  const row = await db.attachment.findUnique({ where: { id }, include: { donation: { select: { createdById: true } } } });
  if (!row) return null;
  const allowed = row.donation
    ? can(actor, "donasi.lihatSemua") || row.donation.createdById === actor.id
    : can(actor, "stok.lihat");
  if (!allowed) return null;
  try {
    return { mime: row.mime, bytes: await readFile(path.join(dir(), row.file)) };
  } catch {
    return null;
  }
}
