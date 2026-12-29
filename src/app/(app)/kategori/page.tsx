import type { Metadata } from "next";
import { archiveCategoryAction, createCategoryAction, createTypeAction, renameTypeAction, updateCategoryAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { CodeTag, PageHeader } from "@/components/ui";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/services/master";

export const metadata: Metadata = { title: "Kategori" };

export default async function CategoriesPage() {
  const user = await requireUser("master.lihat");
  const categories = await listCategories(user);
  const manage = can(user, "master.kelola");
  return (
    <>
      <PageHeader title="Kategori" note="Huruf kategori dan nomor tipe membentuk awal kode inventaris, misalnya C1." />
      {manage && (
        <details className="panel mb-5">
          <summary className="px-5 py-4 font-semibold">Tambah kategori</summary>
          <ActionForm action={createCategoryAction} resetOnSuccess className="grid items-start gap-4 border-t border-line p-5 sm:grid-cols-[7rem_1fr_1fr]">
            <Field label="Kode" name="code" maxLength={1} placeholder="G" required />
            <Field label="Nama kategori" name="name" maxLength={100} required />
            <Field label="Keterangan (opsional)" name="description" maxLength={500} />
            <div><Submit>Tambah</Submit></div>
          </ActionForm>
        </details>
      )}
      <ul className="panel divide-y divide-line">
        {categories.map((c) => (
          <li key={c.id} className="p-5">
            <div className="flex flex-wrap items-center gap-3">
              <CodeTag>{c.code}</CodeTag>
              <h2 className="text-lg font-bold">{c.name}</h2>
              <span className="text-ink-600">{c.archivedAt ? "Diarsipkan" : `${c._count.items} barang`}</span>
            </div>
            {c.description && <p className="mt-1 text-ink-600">{c.description}</p>}
            <p className="mt-2 text-[15px]">{c.types.length ? c.types.map((t) => `${c.code}${t.number} ${t.name}`).join(", ") : "Belum ada tipe."}</p>
            {manage && (
              <details className="mt-2">
                <summary className="inline-block py-2 text-[15px] font-semibold text-pine-700">Kelola {c.name}</summary>
                <div className="mt-3 max-w-2xl space-y-6">
                  <ActionForm action={updateCategoryAction.bind(null, c.id)} className="space-y-3">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Nama kategori" name="name" defaultValue={c.name} maxLength={100} required />
                      <Field label="Keterangan (opsional)" name="description" defaultValue={c.description ?? ""} maxLength={500} />
                    </div>
                    <Submit variant="quiet">Simpan kategori</Submit>
                  </ActionForm>
                  <div className="space-y-3">
                    {c.types.map((t) => (
                      <ActionForm key={t.id} action={renameTypeAction.bind(null, t.id)} className="flex flex-wrap items-end gap-2">
                        <div className="min-w-0 flex-1"><Field label={`Nama tipe ${c.code}${t.number}`} name="name" defaultValue={t.name} maxLength={100} required /></div>
                        <Submit variant="quiet">Simpan</Submit>
                      </ActionForm>
                    ))}
                    <ActionForm action={createTypeAction.bind(null, c.id)} resetOnSuccess className="flex flex-wrap items-start gap-2">
                      <div className="w-28"><Field label="Nomor baru" name="number" type="number" inputMode="numeric" min={1} max={99} required /></div>
                      <div className="min-w-40 flex-1"><Field label="Nama tipe baru" name="name" maxLength={100} required /></div>
                      <div className="sm:pt-6.5"><Submit variant="quiet">Tambah tipe</Submit></div>
                    </ActionForm>
                  </div>
                  <ActionForm key={String(!!c.archivedAt)} action={archiveCategoryAction.bind(null, c.id, !c.archivedAt)} confirm={c.archivedAt ? undefined : `Arsipkan kategori ${c.name}?`}>
                    <Submit variant={c.archivedAt ? "quiet" : "danger"}>{c.archivedAt ? "Pulihkan kategori" : "Arsipkan kategori"}</Submit>
                  </ActionForm>
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
