import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { changePasswordAction, logoutAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Ganti kata sandi" };

export default async function ChangePasswordPage() {
  const user = await currentUser();
  if (!user) redirect("/masuk");
  return (
    <main className="mx-auto max-w-md px-5 py-12">
      <h1 className="text-2xl font-bold tracking-tight">Ganti kata sandi</h1>
      <p className="mt-1 mb-6 text-ink-600">
        {user.mustChangePassword ? "Kata sandi Anda masih sementara. Buat yang baru untuk melanjutkan." : "Perangkat lain yang memakai akun ini akan keluar otomatis."}
      </p>
      <div className="panel p-6">
        <ActionForm action={changePasswordAction}>
          <Field label="Kata sandi saat ini" name="current" type="password" autoComplete="current-password" required />
          <Field label="Kata sandi baru" name="password" type="password" autoComplete="new-password" hint="Minimal 10 karakter." required />
          <Field label="Ulangi kata sandi baru" name="confirm" type="password" autoComplete="new-password" required />
          <Submit>Simpan kata sandi</Submit>
        </ActionForm>
      </div>
      {user.mustChangePassword ? (
        <form action={logoutAction} className="mt-4"><button className="btn btn-quiet">Keluar</button></form>
      ) : (
        <Link href="/" className="btn btn-quiet mt-4">Batal</Link>
      )}
    </main>
  );
}
