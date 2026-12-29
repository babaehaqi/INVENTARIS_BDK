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
};
const FIELD: Record<string, string> = {
  name: "Nama", description: "Keterangan", code: "Kode", number: "Nomor", address: "Alamat", unit: "Satuan", brand: "Merek",
  minStock: "Batas stok menipis", tracksExpiry: "Kedaluwarsa", tracking: "Pencatatan", role: "Peran", email: "Email", active: "Aktif",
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
