import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { updateItemAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/form";
import { CodeTag, PageHeader } from "@/components/ui";
import { positiveInt } from "@/lib/format";
import { classCode } from "@/lib/item-code";
import { requireUser } from "@/lib/session";
import { getItem } from "@/services/items";
import { ItemFields } from "../../item-fields";

export const metadata: Metadata = { title: "Ubah barang" };

export default async function EditItemPage({ params }: PageProps<"/barang/[id]/ubah">) {
  const user = await requireUser("barang.kelola");
  const id = positiveInt((await params).id);
  const item = id ? await getItem(user, id) : null;
  if (!item) notFound();
  if (item.archivedAt) redirect(`/barang/${item.id}`);
  const { name, tracking, unit, brand, minStock, tracksExpiry, description } = item;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Ubah barang" note={<CodeTag>{classCode(item.type)}</CodeTag>} />
      <div className="panel p-5 sm:p-6">
        <ActionForm action={updateItemAction.bind(null, item.id)}>
          <ItemFields item={{ name, tracking, unit, brand, minStock, tracksExpiry, description }} />
          <div className="flex gap-2"><Submit>Simpan perubahan</Submit><Link href={`/barang/${item.id}`} className="btn btn-quiet">Batal</Link></div>
        </ActionForm>
      </div>
    </div>
  );
}
