import type { Metadata } from "next";
import { archiveWarehouseAction, saveWarehouseAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { CodeTag, PageHeader } from "@/components/ui";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listWarehouses } from "@/services/master";

export const metadata: Metadata = { title: "Lokasi" };

function Fields({ w }: { w?: { code: string; name: string; address: string | null } }) {
  return (
    <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
      <Field label="Kode" name="code" defaultValue={w?.code} inputMode="numeric" maxLength={2} required />
      <Field label="Nama lokasi" name="name" defaultValue={w?.name} maxLength={100} required />
      <Field label="Alamat (opsional)" name="address" defaultValue={w?.address ?? ""} maxLength={500} />
    </div>
  );
}

export default async function WarehousesPage() {
  const user = await requireUser("master.lihat");
  const warehouses = await listWarehouses(user);
  const manage = can(user, "master.kelola");
  return (
    <>
      <PageHeader title="Lokasi" note="Kode lokasi menjadi bagian dari kode barang." />
      {manage && (
        <details className="panel mb-5">
          <summary className="px-5 py-4 font-semibold">Tambah lokasi</summary>
          <ActionForm action={saveWarehouseAction.bind(null, null)} resetOnSuccess className="space-y-4 border-t border-line p-5">
            <Fields /><Submit>Tambah</Submit>
          </ActionForm>
        </details>
      )}
      <ul className="panel divide-y divide-line">
        {warehouses.map((w) => (
          <li key={w.id} className="p-5">
            <div className="flex flex-wrap items-center gap-3">
              <CodeTag>{w.code}</CodeTag><h2 className="text-lg font-bold">{w.name}</h2>
              {w.archivedAt && <span className="text-ink-600">Diarsipkan</span>}
            </div>
            <p className="mt-1 text-ink-600">{w.address ?? "Alamat belum diisi."}</p>
            {manage && (
              <details className="mt-2">
                <summary className="inline-block py-2 text-[15px] font-semibold text-pine-700">Kelola {w.name}</summary>
                <div className="mt-3 space-y-5">
                  <ActionForm action={saveWarehouseAction.bind(null, w.id)} className="space-y-4"><Fields w={w} /><Submit variant="quiet">Simpan lokasi</Submit></ActionForm>
                  <ActionForm key={String(!!w.archivedAt)} action={archiveWarehouseAction.bind(null, w.id, !w.archivedAt)} confirm={w.archivedAt ? undefined : `Arsipkan ${w.name}?`}>
                    <Submit variant={w.archivedAt ? "quiet" : "danger"}>{w.archivedAt ? "Pulihkan lokasi" : "Arsipkan lokasi"}</Submit>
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
