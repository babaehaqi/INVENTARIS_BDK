"use client";

import Link from "next/link";
import { useState } from "react";
import { createOutgoingAction } from "@/app/actions";
import { ActionForm, Field, Select, Submit, TextArea } from "@/components/form";
import { ALLOCATION_LABEL } from "@/lib/format";

type Item = { id: number; code: string; name: string; unit: string; sources: { warehouseId: number; warehouse: string; allocation: keyof typeof ALLOCATION_LABEL; available: number }[] };

export function RequestForm({ loan, items, today }: { loan: boolean; items: Item[]; today: string }) {
  const [itemId, setItemId] = useState("");
  const [source, setSource] = useState("");
  const [start, setStart] = useState(today);
  const item = items.find((i) => String(i.id) === itemId);
  const chosen = item?.sources.find((s) => `${s.warehouseId}:${s.allocation}` === source);
  return (
    <ActionForm action={createOutgoingAction.bind(null, loan)}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Barang" name="itemId" value={itemId} required onChange={(e) => { setItemId(e.target.value); setSource(""); }}>
          <option value="">Pilih barang</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name} · {i.code}</option>)}
        </Select>
        <Select label="Ambil dari" name="source" value={source} required onChange={(e) => setSource(e.target.value)}>
          <option value="">{item ? "Pilih sumber stok" : "Pilih barang dulu"}</option>
          {item?.sources.map((s) => <option key={`${s.warehouseId}:${s.allocation}`} value={`${s.warehouseId}:${s.allocation}`}>{s.warehouse} · {ALLOCATION_LABEL[s.allocation]} · {s.available} {item.unit}</option>)}
        </Select>
        <Field label={item ? `Jumlah (${item.unit})` : "Jumlah"} name="quantity" type="number" inputMode="numeric" min={1} max={chosen?.available} hint={chosen && `Tersedia ${chosen.available} ${item?.unit}`} required />
        <Field label={loan ? "Keperluan" : "Tujuan penggunaan"} name="purpose" placeholder="Misalnya bakti sosial" maxLength={500} required />
        <Field label={loan ? "Tanggal pinjam" : "Tanggal keluar"} name="startDate" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
        {loan && <Field label="Batas pengembalian" name="dueDate" type="date" min={start} required />}
      </div>
      <h2 className="border-t border-line pt-5 text-lg font-bold">{loan ? "Peminjam" : "Penerima"}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={loan ? "Nama peminjam" : "Nama penerima"} name="personName" maxLength={150} required />
        <Field label={loan ? "Nomor telepon" : "Nomor telepon (opsional)"} name="personPhone" type="tel" maxLength={30} required={loan} />
        <Field label="Jabatan (opsional)" name="personPosition" maxLength={100} />
        <Field label="Divisi atau instansi (opsional)" name="institution" maxLength={150} />
        {loan && <Field label="Hubungan dengan yayasan" name="relation" placeholder="Misalnya relawan aktif" hint="Peminjaman hanya untuk pihak yang dikenal yayasan." maxLength={200} required />}
      </div>
      <TextArea label="Keterangan (opsional)" name="note" maxLength={1000} />
      <div className="flex flex-wrap gap-2"><Submit>Ajukan ke pimpinan</Submit><Link href={loan ? "/peminjaman" : "/pengeluaran"} className="btn btn-quiet">Batal</Link></div>
    </ActionForm>
  );
}
