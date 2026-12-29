import Link from "next/link";
import type { ReactNode } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTime } from "@/lib/format";

export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {note && <p className="mt-1 max-w-prose text-ink-600">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

const TONE: Record<string, string> = {
  MENUNGGU: "bg-tag-50 border-tag-300", DIAJUKAN: "bg-tag-50 border-tag-300", DIPINJAM: "bg-tag-50 border-tag-300",
  DISETUJUI: "bg-pine-100 border-pine-700/40", DITOLAK: "bg-red-50 border-red-700/40 text-red-800", TERLAMBAT: "bg-red-50 border-red-700/40 text-red-800",
};
export function Status({ value, labels }: { value: string; labels: Record<string, string> }) {
  return <span className={`inline-block rounded-md border px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${TONE[value] ?? "border-line bg-canvas"}`}>{labels[value]}</span>;
}

export function StatusFilter({ base, labels, current }: { base: string; labels: Record<string, string>; current?: string }) {
  return (
    <nav aria-label="Saring status" className="mb-4 flex flex-wrap gap-2">
      {[["", "Semua"], ...Object.entries(labels)].map(([value, label]) => (
        <Link key={value} href={value ? `${base}?status=${value}` : base} aria-current={(current ?? "") === value ? "true" : undefined}
          className={`inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold ${(current ?? "") === value ? "border-pine-700 bg-pine-700 text-white" : "border-line bg-white hover:bg-canvas"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function Details({ rows }: { rows: (readonly [string, ReactNode] | null)[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {rows.filter((r) => r !== null).map(([k, v]) => (
        <div key={k} className="min-w-0"><dt className="text-sm text-ink-600">{k}</dt><dd className="font-medium break-words whitespace-pre-line">{v || "–"}</dd></div>
      ))}
    </dl>
  );
}

export function Attachments({ files }: { files: { id: number; kind: string; mime: string }[] }) {
  if (!files.length) return null;
  return (
    <ul className="mt-5 flex flex-wrap gap-3 border-t border-line pt-5">
      {files.map((f) => {
        const label = f.kind === "FOTO" ? "Foto barang" : "Struk";
        return (
          <li key={f.id}>
            <a href={`/berkas/${f.id}`} target="_blank" className="block text-sm font-semibold text-pine-700 underline underline-offset-4">
              {/* Berkas dilindungi hak akses, jadi tidak lewat pengoptimal gambar. */}
              {f.mime.startsWith("image/") && <img src={`/berkas/${f.id}`} alt="" loading="lazy" className="mb-1 h-28 w-36 rounded-lg border border-line object-cover" />}
              {label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Kode inventaris, dibentuk seperti label fisik yang ditempel di barang. */
export function CodeTag({ children }: { children: ReactNode }) {
  return <span className="code-tag">{children}</span>;
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Halaman" className="mt-4 flex items-center justify-between gap-3 text-sm">
      {page > 1 ? <Link className="btn btn-quiet" href={href(page - 1)}>Sebelumnya</Link> : <span />}
      <span>Halaman {page} dari {pages}</span>
      {page < pages ? <Link className="btn btn-quiet" href={href(page + 1)}>Berikutnya</Link> : <span />}
    </nav>
  );
}

const ACTION: Record<string, string> = {
  BUAT: "menambahkan", UBAH: "mengubah", ARSIPKAN: "mengarsipkan", PULIHKAN: "memulihkan",
  RESET_SANDI: "mereset kata sandi", GANTI_SANDI: "mengganti kata sandi", MASUK: "masuk ke sistem",
  SETUJUI: "menyetujui", TOLAK: "menolak", SERAHKAN: "menyerahkan", KEMBALIKAN: "mencatat pengembalian",
  BATALKAN: "membatalkan", TIDAK_DITERIMA: "menyatakan tidak diterima dari",
};
const FIELD: Record<string, string> = {
  name: "Nama", description: "Keterangan", code: "Kode", number: "Nomor", address: "Alamat", unit: "Satuan", brand: "Merek",
  minStock: "Batas stok menipis", tracksExpiry: "Kedaluwarsa", tracking: "Pencatatan", label: "Nama unit", serialNumber: "Nomor seri", price: "Harga", note: "Catatan", unitCode: "Kode", checkNote: "Perlu diperiksa",
  role: "Peran", email: "Email", active: "Aktif",
};
const show = (v: unknown) => (v === null || v === "" ? "kosong" : v === true ? "ya" : v === false ? "tidak" : String(v));

type Log = { id: number; action: string; entity: string; summary: string; changes: Prisma.JsonValue; createdAt: Date; user: { name: string } | null };

export function ActivityList({ logs }: { logs: Log[] }) {
  if (!logs.length) return <p className="p-5 text-ink-600">Belum ada aktivitas.</p>;
  return (
    <ol className="divide-y divide-line">
      {logs.map((log) => (
        <li key={log.id} className="px-5 py-3.5 text-[15px]">
          <p>
            <strong className="font-semibold">{log.user?.name ?? "Sistem"}</strong> {ACTION[log.action] ?? log.action}
            {log.action !== "MASUK" && log.action !== "GANTI_SANDI" && <> {log.entity.toLowerCase()} <span className="font-medium">{log.summary}</span></>}
          </p>
          {log.action === "UBAH" && log.changes && (
            <ul className="mt-1 text-sm text-ink-600">
              {Object.entries(log.changes as Record<string, [unknown, unknown]>).map(([k, [a, b]]) => (
                <li key={k} className="break-words">{FIELD[k] ?? k}: {show(a)} → {show(b)}</li>
              ))}
            </ul>
          )}
          <time dateTime={log.createdAt.toISOString()} className="text-sm text-ink-600">{formatDateTime(log.createdAt)}</time>
        </li>
      ))}
    </ol>
  );
}
