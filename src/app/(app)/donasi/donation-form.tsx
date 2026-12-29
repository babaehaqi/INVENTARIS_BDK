"use client";

import Link from "next/link";
import { useState } from "react";
import { saveDonationAction } from "@/app/actions";
import { ActionForm, ErrorText, Field, FileField, Select, Submit, TextArea } from "@/components/form";

type Line = { name: string; quantity: number; unit: string; condition: string; expiresAt: string };
type Donation = { id: number; donorName: string; donorPhone: string | null; arrivedAt: string; note: string | null; lines: Line[]; files: number };

export function DonationForm({ donation, today }: { donation?: Donation; today: string }) {
  const [rows, setRows] = useState<{ key: number; line?: Line }[]>(donation?.lines.map((line, key) => ({ key, line })) ?? [{ key: 0 }]);
  return (
    <ActionForm action={saveDonationAction.bind(null, donation?.id ?? null)} className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Nama donatur" name="donorName" defaultValue={donation?.donorName} maxLength={150} hint="Tulis Hamba Allah jika anonim." required />
        <Field label="Nomor telepon (opsional)" name="donorPhone" type="tel" defaultValue={donation?.donorPhone ?? ""} maxLength={30} />
        <Field label="Tanggal diterima" name="arrivedAt" type="date" max={today} defaultValue={donation?.arrivedAt ?? today} required />
      </div>
      <fieldset>
        <legend className="mb-2 text-lg font-bold">Barang yang didonasikan</legend>
        <ul className="space-y-4">
          {rows.map(({ key, line }, i) => (
            <li key={key} className="rounded-lg bg-canvas p-4">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-[2fr_1fr_1fr_1fr_1.3fr]">
                <div className="col-span-2 lg:col-span-1"><Field label="Nama barang" name={`lines.${i}.name`} defaultValue={line?.name} maxLength={150} required /></div>
                <Field label="Jumlah" name={`lines.${i}.quantity`} type="number" inputMode="numeric" min={1} defaultValue={line?.quantity} required />
                <Field label="Satuan" name={`lines.${i}.unit`} defaultValue={line?.unit} placeholder="kg, dus" maxLength={30} required />
                <Select label="Kondisi" name={`lines.${i}.condition`} defaultValue={line?.condition ?? "BAIK"}><option value="BAIK">Baik</option><option value="RUSAK">Rusak</option></Select>
                <Field label="Kedaluwarsa" name={`lines.${i}.expiresAt`} type="date" defaultValue={line?.expiresAt} hint="Jika ada" />
              </div>
              {rows.length > 1 && <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-red-700 underline underline-offset-4" onClick={() => setRows(rows.filter((r) => r.key !== key))}>Hapus barang {i + 1}</button>}
            </li>
          ))}
        </ul>
        <ErrorText name="lines" />
        {rows.length < 50 && <button type="button" className="btn btn-quiet mt-3" onClick={() => setRows([...rows, { key: Math.max(...rows.map((r) => r.key)) + 1 }])}>Tambah barang lain</button>}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <FileField label="Foto barang (opsional)" name="foto" hint={donation?.files ? "Lampiran lama tetap tersimpan." : undefined} />
        <FileField label="Struk atau surat (opsional)" name="struk" pdf />
      </div>
      <TextArea label="Keterangan (opsional)" name="note" defaultValue={donation?.note ?? ""} maxLength={1000} />
      <div className="flex flex-wrap gap-2"><Submit>{donation ? "Kirim perbaikan" : "Kirim untuk diverifikasi"}</Submit><Link href={donation ? `/donasi/${donation.id}` : "/donasi"} className="btn btn-quiet">Batal</Link></div>
    </ActionForm>
  );
}
