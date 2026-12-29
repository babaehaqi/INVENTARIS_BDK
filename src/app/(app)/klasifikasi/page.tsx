import type { Metadata } from "next";
import Link from "next/link";
import { createCategoryAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { CodeTag, PageHeader } from "@/components/ui";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/services/master";

export const metadata: Metadata = { title: "Klasifikasi" };

export default async function CategoriesPage() {
  const user = await requireUser("master.lihat");
  const categories = await listCategories(user);
  return (
    <>
      <PageHeader title="Klasifikasi" note="Kode barang: klasifikasi-jenis.tipe.lokasi.nomor urut.tahun pembelian. Contoh D-06.06.01.0019.21." />
      {can(user, "master.kelola") && (
        <details className="panel mb-5">
          <summary className="px-5 py-4 font-semibold">Tambah klasifikasi</summary>
          <ActionForm action={createCategoryAction} resetOnSuccess className="grid items-start gap-4 border-t border-line p-5 sm:grid-cols-[7rem_1fr_1fr]">
            <Field label="Kode" name="code" maxLength={1} placeholder="G" required />
            <Field label="Nama klasifikasi" name="name" maxLength={100} required />
            <Field label="Keterangan (opsional)" name="description" maxLength={500} />
            <div><Submit>Tambah</Submit></div>
          </ActionForm>
        </details>
      )}
      <ul className="panel divide-y divide-line">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/klasifikasi/${c.id}`} className="block p-5 hover:bg-canvas">
              <span className="flex flex-wrap items-center gap-3">
                <CodeTag>{c.code}</CodeTag><strong className="text-lg font-bold">{c.name}</strong>
                <span className="text-ink-600">{c.archivedAt ? "Diarsipkan" : `${c.kinds.length} jenis, ${c.kinds.reduce((n, k) => n + k.types.length, 0)} tipe`}</span>
              </span>
              <span className="mt-2 block max-w-prose text-[15px] text-ink-600">{c.kinds.map((k) => k.name).join(", ") || "Belum ada jenis."}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
