"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import type { FormState } from "@/lib/form-state";
import { positiveInt } from "@/lib/format";
import { clearSessionCookie, currentUser, requireUser, sessionToken, setSessionCookie } from "@/lib/session";
import * as auth from "@/services/auth";
import * as donations from "@/services/donations";
import * as items from "@/services/items";
import * as master from "@/services/master";
import * as outgoing from "@/services/outgoing";
import * as receipts from "@/services/receipts";
import * as units from "@/services/units";
import * as users from "@/services/users";

const read = (form: FormData) => Object.fromEntries(form);

const uploads = (form: FormData) => ({ foto: form.get("foto"), struk: form.get("struk") });

/** Mengubah isian "lines.0.name", "lines.0.unit", ... menjadi daftar objek. */
function readList(form: FormData, group: string) {
  const rows: Record<string, FormDataEntryValue>[] = [];
  for (const [key, value] of form) {
    const [head, index, field] = key.split(".");
    if (head !== group || !field || !/^\d{1,3}$/.test(index)) continue;
    (rows[Number(index)] ??= {})[field] = value;
  }
  return Array.from(rows, (r) => r ?? {});
}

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
  return run(() => master.createCategory(user, read(form)), "Klasifikasi ditambahkan.");
}

export async function updateCategoryAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.updateCategory(user, safeId(id), read(form)));
}

export async function archiveCategoryAction(id: number, archived: boolean, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.setCategoryArchived(user, safeId(id), archived === true), archived ? "Klasifikasi diarsipkan." : "Klasifikasi dipulihkan.");
}

export async function createKindAction(categoryId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.createKind(user, safeId(categoryId), read(form)), "Jenis ditambahkan.");
}

export async function renameKindAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.renameKind(user, safeId(id), read(form)));
}

export async function createTypeAction(kindId: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.createType(user, safeId(kindId), read(form)), "Tipe ditambahkan.");
}

export async function renameTypeAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.renameType(user, safeId(id), read(form)));
}

export async function updateUnitAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => units.updateUnit(user, safeId(id), read(form)));
}

export async function resolveUnitAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => units.resolveUnit(user, safeId(id), read(form)), "Unit selesai diperiksa.");
}

export async function saveWarehouseAction(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.saveWarehouse(user, id === null ? null : safeId(id), read(form)));
}

export async function archiveWarehouseAction(id: number, archived: boolean, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(() => master.setWarehouseArchived(user, safeId(id), archived === true), archived ? "Lokasi diarsipkan." : "Lokasi dipulihkan.");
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

export async function saveDonationAction(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const input = { ...read(form), lines: readList(form, "lines") };
  let target = id;
  const state = await run(async () => {
    if (id === null) target = (await donations.createDonation(user, input, uploads(form))).id;
    else await donations.updateDonation(user, safeId(id), input, uploads(form));
  });
  if (state.ok) redirect(`/donasi/${target}`);
  return state;
}

export async function verifyDonationAction(id: number, version: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => donations.verifyDonation(user, safeId(id), { ...read(form), version }), "Keputusan tersimpan.");
}

export async function declineLineAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => donations.declineLine(user, safeId(id), read(form)));
}

export async function createReceiptAction(lineId: number | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let id = 0;
  const state = await run(async () => {
    id = (await receipts.createReceipt(user, read(form), uploads(form), lineId === null ? undefined : safeId(lineId))).id;
  });
  if (state.ok) redirect(`/penerimaan/${id}`);
  return state;
}

export async function createOutgoingAction(loan: boolean, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let id = 0;
  const state = await run(async () => {
    id = (await outgoing.createOutgoing(user, loan === true ? "PINJAM" : "KELUAR", read(form))).id;
  });
  if (state.ok) redirect(`/${loan ? "peminjaman" : "pengeluaran"}/${id}`);
  return state;
}

export async function decideOutgoingAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => outgoing.decideOutgoing(user, safeId(id), read(form)), "Keputusan tersimpan.");
}

export async function cancelOutgoingAction(id: number, _: FormState): Promise<FormState> {
  const user = await requireUser();
  return run(() => outgoing.cancelOutgoing(user, safeId(id)), "Permintaan dibatalkan.");
}

export async function handOverAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => outgoing.handOver(user, safeId(id), { ...read(form), lotIds: form.getAll("lotIds") }), "Penyerahan tercatat.");
}

export async function returnLoanAction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  return run(() => outgoing.returnLoan(user, safeId(id), { ...read(form), entries: readList(form, "entries") }), "Pengembalian tercatat.");
}
