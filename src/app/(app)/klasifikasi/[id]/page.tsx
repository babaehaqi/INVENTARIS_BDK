import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveCategoryAction, createKindAction, createTypeAction, renameKindAction, renameTypeAction, updateCategoryAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { CodeTag, PageHeader } from "@/components/ui";
import { positiveInt } from "@/lib/format";
import { pad } from "@/lib/item-code";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { getCategory } from "@/services/master";

export const metadata: Metadata = { title: "Detail klasifikasi" };

const next = (rows: { number: number }[]) => Math.min(99, Math.max(0, ...rows.map((r) => r.number)) + 1);

function AddNumbered({ label, action, number }: { label: string; action: Parameters<typeof ActionForm>[0]["action"]; number: number }) {
  return (
    <ActionForm key={number} action={action} resetOnSuccess className="flex flex-wrap items-start gap-2">
      <div className="w-28"><Field label="Nomor baru" name="number" type="number" inputMode="numeric" min={1} max={99} defaultValue={number} required /></div>
      <div className="min-w-40 flex-1"><Field label={`Nama ${label} baru`} name="name" maxLength={100} required /></div>
      <div className="sm:pt-6.5"><Submit variant="quiet">Tambah {label}</Submit></div>
    </ActionForm>
  );
}

function Rename({ label, name, action }: { label: string; name: string; action: Parameters<typeof ActionForm>[0]["action"] }) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1"><Field label={label} name="name" defaultValue={name} maxLength={100} required /></div>
      <Submit variant="quiet">Simpan</Submit>
    </ActionForm>
  );
}

export default async function CategoryPage({ params }: PageProps<"/klasifikasi/[id]">) {
  const user = await requireUser("master.lihat");
  const id = positiveInt((await params).id);
  const c = id ? await getCategory(user, id) : null;
  if (!c) notFound();
  const manage = can(user, "master.kelola");
  return (
    <>
      <PageHeader title={`${c.code} · ${c.name}`} note={c.archivedAt ? "Diarsipkan" : c.description}>
        <Link href="/klasifikasi" className="btn btn-quiet">Semua klasifikasi</Link>
      </PageHeader>
      {manage && (
        <details className="panel mb-5">
          <summary className="px-5 py-4 font-semibold">Kelola {c.name}</summary>
          <div className="max-w-2xl space-y-6 border-t border-line p-5">
            <AddNumbered label="jenis" action={createKindAction.bind(null, c.id)} number={next(c.kinds)} />
            <ActionForm action={updateCategoryAction.bind(null, c.id)} className="space-y-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama klasifikasi" name="name" defaultValue={c.name} maxLength={100} required />
                <Field label="Keterangan (opsional)" name="description" defaultValue={c.description ?? ""} maxLength={500} />
              </div>
              <Submit variant="quiet">Simpan klasifikasi</Submit>
            </ActionForm>
            <ActionForm key={String(!!c.archivedAt)} action={archiveCategoryAction.bind(null, c.id, !c.archivedAt)} confirm={c.archivedAt ? undefined : `Arsipkan klasifikasi ${c.name}?`}>
              <Submit variant={c.archivedAt ? "quiet" : "danger"}>{c.archivedAt ? "Pulihkan klasifikasi" : "Arsipkan klasifikasi"}</Submit>
            </ActionForm>
          </div>
        </details>
      )}
      <div className="space-y-4">
        {!c.kinds.length && <p className="panel p-5 text-ink-600">Belum ada jenis.</p>}
        {c.kinds.map((k) => {
          const code = `${c.code}-${pad(k.number)}`;
          return (
            <details key={k.id} className="panel" open={c.kinds.length === 1}>
              <summary className="px-5 py-4"><span className="inline-flex flex-wrap items-center gap-3 align-middle"><CodeTag>{code}</CodeTag><strong className="font-bold">{k.name}</strong><span className="text-ink-600">{k.types.length} tipe</span></span></summary>
              <div className="border-t border-line p-5">
                <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[15px] font-semibold text-pine-700">
                  <Link href={`/barang?kelompok=${code}`} className="underline underline-offset-4">Lihat barang</Link>
                  <Link href={`/label?jenis=${k.id}`} className="underline underline-offset-4">Cetak semua label</Link>
                </div>
                <ul className="gap-x-8 text-[15px] sm:columns-2 lg:columns-3">
                  {k.types.map((t) => (
                    <li key={t.id} className="flex break-inside-avoid gap-3 py-1"><span className="font-semibold tabular-nums">{pad(t.number)}</span><span className="min-w-0 flex-1 break-words">{t.name}</span>{t._count.items > 0 && <span className="text-ink-600 tabular-nums">{t._count.items}</span>}</li>
                  ))}
                </ul>
                {manage && (
                  <details className="mt-3">
                    <summary className="inline-block py-2 text-[15px] font-semibold text-pine-700">Tambah atau ubah nama</summary>
                    <div className="mt-3 max-w-2xl space-y-3">
                      <AddNumbered label="tipe" action={createTypeAction.bind(null, k.id)} number={next(k.types)} />
                      <Rename label={`Nama jenis ${code}`} name={k.name} action={renameKindAction.bind(null, k.id)} />
                      {k.types.map((t) => <Rename key={t.id} label={`Nama tipe ${code}.${pad(t.number)}`} name={t.name} action={renameTypeAction.bind(null, t.id)} />)}
                    </div>
                  </details>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}
