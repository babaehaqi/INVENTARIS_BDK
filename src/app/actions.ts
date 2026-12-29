"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import type { FormState } from "@/lib/form-state";
import { positiveInt } from "@/lib/format";
import { clearSessionCookie, currentUser, requireUser, sessionToken, setSessionCookie } from "@/lib/session";
import * as auth from "@/services/auth";
import * as items from "@/services/items";
import * as master from "@/services/master";
import * as users from "@/services/users";

const read = (form: FormData) => Object.fromEntries(form);

function safeId(value: unknown) {
  const id = positiveInt(value);
  if (!id) throw new AppError("Data tidak ditemukan.");
  return id;
}

async function run(work: () => Promise<FormState | void>, success = "Tersimpan."): Promise<FormState> {
  try {
    const result = await work();
    revalidatePath("/", "layout");
    return { ok: true, message: success, ...result };
  } catch (e) {
    if (e instanceof AppError) return { message: e.message, errors: e.fields };
    console.error(e);
    return { message: "Data belum tersimpan karena gangguan sistem. Coba lagi sebentar." };
  }
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const state = await run(async () => {
    const { token, expiresAt } = await auth.login(form.get("email"), form.get("password"));
    await setSessionCookie(token, expiresAt);
  });
  if (state.ok) redirect("/");
  return state;
}

export async function logoutAction() {
  const token = await sessionToken();
  if (token) await auth.logout(token);
  await clearSessionCookie();
  redirect("/masuk");
}

export async function changePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  const token = await sessionToken();
  if (!user || !token) redirect("/masuk");
  const state = await run(() => auth.changePassword(user, read(form), token));
  if (state.ok) redirect("/");
  return state;
}

export async function createItemAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let id = 0;
  const state = await run(async () => {
    id = (await items.createItem(user, read(form))).id;
  });
  if (state.ok) redirect(`/barang/${id}`);
  return state;
}

export async function updateItemAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const state = await run(() => items.updateItem(user, safeId(id), read(form)));
  if (state.ok) redirect(`/barang/${id}`);
  return state;
}

export async function archiveItemAction(id: number, archived: boolean, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(() => items.setItemArchived(user, safeId(id), archived === true), archived ? "Barang diarsipkan." : "Barang dipulihkan.");
}

export async function createCategoryAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.createCategory(user, read(form)), "Kategori ditambahkan.");
}

export async function updateCategoryAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.updateCategory(user, safeId(id), read(form)));
}

export async function archiveCategoryAction(id: number, archived: boolean, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.setCategoryArchived(user, safeId(id), archived === true), archived ? "Kategori diarsipkan." : "Kategori dipulihkan.");
}

export async function createTypeAction(categoryId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.createType(user, safeId(categoryId), read(form)), "Tipe ditambahkan.");
}

export async function renameTypeAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.renameType(user, safeId(id), read(form)));
}

export async function saveWarehouseAction(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.saveWarehouse(user, id === null ? null : safeId(id), read(form)));
}

export async function archiveWarehouseAction(id: number, archived: boolean, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.setWarehouseArchived(user, safeId(id), archived === true), archived ? "Gudang diarsipkan." : "Gudang dipulihkan.");
}

export async function createUserAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(async () => ({ secret: await users.createUser(user, read(form)) }), "Akun dibuat.");
}

export async function updateUserAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => users.updateUser(user, safeId(id), read(form)));
}

export async function resetPasswordAction(id: number, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(async () => ({ secret: await users.resetPassword(user, safeId(id)) }), "Kata sandi direset.");
}
