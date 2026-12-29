"use client";

import { useState } from "react";
import { Check, Field, Select, TextArea } from "@/components/form";
import { TRACKING_LABEL } from "@/lib/format";

type Defaults = { name: string; tracking: "ASET" | "HABIS_PAKAI"; unit: string; brand: string | null; minStock: number; tracksExpiry: boolean; description: string | null };

export function ItemFields({ item }: { item?: Defaults }) {
  const [tracking, setTracking] = useState<string>(item?.tracking ?? "");
  return (
    <>
      <Field label="Nama barang" name="name" defaultValue={item?.name} maxLength={150} required />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Cara pencatatan" name="tracking" value={tracking} onChange={(e) => setTracking(e.target.value)} required
          hint={tracking === "ASET" ? "Untuk kendaraan, elektronik, dan barang yang dilacak satu per satu." : tracking ? "Untuk sembako dan barang yang jumlahnya berkurang." : undefined}>
          <option value="">Pilih cara pencatatan</option>
          {Object.entries(TRACKING_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Field label="Satuan" name="unit" defaultValue={item?.unit} placeholder="unit, kg, dus" maxLength={30} required />
        <Field label="Merek (opsional)" name="brand" defaultValue={item?.brand ?? ""} maxLength={100} />
        <Field label="Batas stok menipis" name="minStock" type="number" inputMode="numeric" min={0} defaultValue={item?.minStock ?? 0} hint="Isi 0 jika tidak perlu peringatan." required />
      </div>
      <Check label="Barang ini memiliki tanggal kedaluwarsa" name="tracksExpiry" defaultChecked={item?.tracksExpiry} />
      <TextArea label="Keterangan (opsional)" name="description" defaultValue={item?.description ?? ""} maxLength={1000} />
    </>
  );
}

type Category = { id: number; code: string; name: string; types: { id: number; number: number; name: string }[] };

export function CodeFields({ categories, year }: { categories: Category[]; year: number }) {
  const [categoryId, setCategoryId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [entryYear, setYear] = useState(String(year));
  const category = categories.find((c) => String(c.id) === categoryId);
  const type = category?.types.find((t) => String(t.id) === typeId);
  return (
    <fieldset className="rounded-lg bg-canvas p-4">
      <legend className="sr-only">Kode inventaris</legend>
      <div className="grid gap-5 sm:grid-cols-3">
        <Select label="Kategori" name="categoryId" value={categoryId} required onChange={(e) => { setCategoryId(e.target.value); setTypeId(""); }}>
          <option value="">Pilih kategori</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
        </Select>
        <Select label="Tipe" name="typeId" value={typeId} required onChange={(e) => setTypeId(e.target.value)}>
          <option value="">{category ? "Pilih tipe" : "Pilih kategori dulu"}</option>
          {category?.types.map((t) => <option key={t.id} value={t.id}>{t.number} · {t.name}</option>)}
        </Select>
        <Field label="Tahun masuk" name="entryYear" type="number" inputMode="numeric" min={1950} max={2100} value={entryYear} onChange={(e) => setYear(e.target.value)} required />
      </div>
      <p className="mt-4 text-sm text-ink-600">
        Kode: <strong className="text-ink-900">{category?.code ?? "–"}{type?.number ?? "–"}-{entryYear || "–"}-</strong>nomor urut otomatis. Kode tidak bisa diubah setelah disimpan.
      </p>
    </fieldset>
  );
}
