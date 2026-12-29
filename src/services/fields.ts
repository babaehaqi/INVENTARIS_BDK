import { z } from "zod";

export const text = (label: string, max: number) =>
  z.string({ error: `${label} wajib diisi.` }).trim().min(1, `${label} wajib diisi.`).max(max, `${label} maksimal ${max} karakter.`);

export const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} maksimal ${max} karakter.`).optional().transform((v) => v || null);

export const int = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} wajib diisi.` })
    .trim()
    .regex(/^\d+$/, `${label} harus berupa angka bulat.`)
    .transform(Number)
    .refine((n) => n >= min && n <= max, `${label} harus antara ${min} dan ${max}.`);

export const checkbox = z.string().optional().transform((v) => v === "on");

const toDate = (v: string) => new Date(`${v}T00:00:00Z`);
const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(toDate(v).getTime()) && toDate(v).toISOString().startsWith(v);

export const date = (label: string) =>
  z.string({ error: `${label} wajib diisi.` }).refine(isDate, `${label} wajib diisi dengan tanggal yang benar.`).transform(toDate);

export const optionalDate = (label: string) =>
  z.string().optional().refine((v) => !v || isDate(v), `${label} tidak valid.`).transform((v) => (v ? toDate(v) : null));

export const quantity = int("Jumlah", 1, 1_000_000);
export const id = (label: string) => int(label, 1, 2_147_483_647);
