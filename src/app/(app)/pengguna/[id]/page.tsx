import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resetPasswordAction, updateUserAction } from "@/app/actions";
import { ActionForm, Check, Submit } from "@/components/form";
import { PageHeader } from "@/components/ui";
import { positiveInt } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getUser } from "@/services/users";
import { UserFields } from "../user-fields";

export const metadata: Metadata = { title: "Ubah pengguna" };

export default async function UserPage({ params }: PageProps<"/pengguna/[id]">) {
  const actor = await requireUser("pengguna.kelola");
  const id = positiveInt((await params).id);
  const user = id ? await getUser(actor, id) : null;
  if (!user) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader title={user.name}><Link href="/pengguna" className="btn btn-quiet">Semua pengguna</Link></PageHeader>
      <div className="panel p-5 sm:p-6">
        <ActionForm action={updateUserAction.bind(null, user.id)}>
          <UserFields user={user} />
          <Check label="Akun aktif dan bisa masuk" name="active" defaultChecked={user.active} />
          <Submit>Simpan perubahan</Submit>
        </ActionForm>
      </div>
      {user.id !== actor.id && (
        <section className="panel mt-6 p-5 sm:p-6">
          <h2 className="text-lg font-bold">Lupa kata sandi</h2>
          <p className="mt-1 mb-4 text-ink-600">Buat kata sandi sementara. Pengguna akan keluar dari semua perangkat.</p>
          <ActionForm action={resetPasswordAction.bind(null, user.id)} confirm={`Reset kata sandi ${user.name}?`}><Submit variant="danger">Reset kata sandi</Submit></ActionForm>
        </section>
      )}
    </div>
  );
}
