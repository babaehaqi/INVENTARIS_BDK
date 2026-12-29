import type { Metadata } from "next";
import Link from "next/link";
import { createItemAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { categoryOptions } from "@/services/master";
import { CodeFields, ItemFields } from "../item-fields";

export const metadata: Metadata = { title: "Tambah barang" };

export default async function NewItemPage() {
  const user = await requireUser("barang.kelola");
  const categories = await categoryOptions(user);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Tambah barang" />
      <div className="panel p-5 sm:p-6">
        <ActionForm action={createItemAction}>
          <CodeFields categories={categories} year={new Date().getFullYear()} />
          <ItemFields />
          <div className="flex gap-2"><Submit>Simpan barang</Submit><Link href="/barang" className="btn btn-quiet">Batal</Link></div>
        </ActionForm>
      </div>
    </div>
  );
}
