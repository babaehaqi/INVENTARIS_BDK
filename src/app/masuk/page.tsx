import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center bg-pine-950 p-5">
      <div className="w-full max-w-sm rounded-xl bg-white p-7">
        <h1 className="text-2xl font-bold tracking-tight">Inventaris Yayasan</h1>
        <p className="mt-1 mb-6 text-ink-600">Masuk dengan akun yang diberikan admin.</p>
        <ActionForm action={loginAction}>
          <Field label="Email" name="email" type="email" autoComplete="username" required />
          <Field label="Kata sandi" name="password" type="password" autoComplete="current-password" required />
          <Submit>Masuk</Submit>
        </ActionForm>
      </div>
    </main>
  );
}
