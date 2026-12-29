import type { Metadata } from "next";
import Link from "next/link";
import { createUserAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/form";
import { PageHeader } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listUsers } from "@/services/users";
import { UserFields } from "./user-fields";

export const metadata: Metadata = { title: "Pengguna" };

export default async function UsersPage() {
  const user = await requireUser("pengguna.kelola");
  const users = await listUsers(user);
  return (
    <>
      <PageHeader title="Pengguna" note="Buat satu akun untuk tiap orang agar riwayat perubahan jelas." />
      <details className="panel mb-5">
        <summary className="px-5 py-4 font-semibold">Tambah pengguna</summary>
        <ActionForm action={createUserAction} resetOnSuccess className="space-y-4 border-t border-line p-5"><UserFields /><Submit>Buat akun</Submit></ActionForm>
      </details>
      <ul className="panel divide-y divide-line">
        {users.map((u) => (
          <li key={u.id}>
            <Link href={`/pengguna/${u.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-canvas">
              <span className="min-w-0"><strong className="font-semibold">{u.name}</strong><span className="block text-sm break-all text-ink-600">{u.email}</span></span>
              <span className="text-[15px]">{ROLE_LABEL[u.role]}{!u.active && " (nonaktif)"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
