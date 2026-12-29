"use client";

import { useState } from "react";
import { Check, Field, Select, TextArea } from "@/components/form";
import { TRACKING_LABEL } from "@/lib/format";
import { pad } from "@/lib/item-code";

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

type Numbered = { id: number; number: number; name: string };
type Category = { id: number; code: string; name: string; kinds: (Numbered & { types: Numbered[] })[] };

export function CodeFields({ categories }: { categories: Category[] }) {
  const [categoryId, setCategoryId] = useState("");
  const [kindId, setKindId] = useState("");
  const [typeId, setTypeId] = useState("");
  const category = categories.find((c) => String(c.id) === categoryId);
  const kind = category?.kinds.find((k) => String(k.id) === kindId);
  const type = kind?.types.find((t) => String(t.id) === typeId);
  return (
    <fieldset className="rounded-lg bg-canvas p-4">
      <legend className="sr-only">Kode barang</legend>
      <div className="grid gap-5 sm:grid-cols-3">
        <Select label="Klasifikasi" name="categoryId" value={categoryId} required onChange={(e) => { setCategoryId(e.target.value); setKindId(""); setTypeId(""); }}>
          <option value="">Pilih klasifikasi</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
        </Select>
        <Select label="Jenis" name="kindId" value={kindId} required onChange={(e) => { setKindId(e.target.value); setTypeId(""); }}>
          <option value="">{category ? "Pilih jenis" : "Pilih klasifikasi dulu"}</option>
          {category?.kinds.map((k) => <option key={k.id} value={k.id}>{pad(k.number)} · {k.name}</option>)}
        </Select>
        <Select label="Tipe" name="typeId" value={typeId} required onChange={(e) => setTypeId(e.target.value)}>
          <option value="">{kind ? "Pilih tipe" : "Pilih jenis dulu"}</option>
          {kind?.types.map((t) => <option key={t.id} value={t.id}>{pad(t.number)} · {t.name}</option>)}
        </Select>
      </div>
      <p className="mt-4 text-sm text-ink-600">
        {category && kind && type && <>Awal kode: <strong className="text-ink-900">{category.code}-{pad(kind.number)}.{pad(type.number)}</strong>. </>}Lokasi, nomor urut, dan tahun ditambahkan untuk tiap unit saat penerimaan. Tipe belum ada? Tambahkan dulu di menu Klasifikasi.
      </p>
    </fieldset>
  );
}
