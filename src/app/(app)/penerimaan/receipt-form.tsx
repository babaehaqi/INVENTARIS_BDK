"use client";

import Link from "next/link";
import { useState } from "react";
import { createReceiptAction } from "@/app/actions";
import { ActionForm, Field, FileField, Select, Submit, TextArea } from "@/components/form";
import { ItemPicker } from "@/components/item-picker";
import { ALLOCATION_LABEL, SOURCE_LABEL } from "@/lib/format";

type Item = { id: number; name: string; type: { name: string }; unit: string; tracking: string; tracksExpiry: boolean };
type Line = { id: number; quantity: number; unit: string; condition: string; expiresAt: string; receivedAt: string };

export function ReceiptForm({ items, warehouses, line, today }: { items: Item[]; warehouses: { id: number; name: string }[]; line?: Line; today: string }) {
  const [itemId, setItemId] = useState("");
  const item = items.find((i) => String(i.id) === itemId);
  return (
    <ActionForm action={createReceiptAction.bind(null, line?.id ?? null)}>
      {!line && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label="Sumber barang" name="source" defaultValue="" required>
            <option value="">Pilih sumber</option>
            {Object.entries(SOURCE_LABEL).filter(([v]) => v !== "DONASI").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <Field label="Asal barang (opsional)" name="sourceName" placeholder="Nama toko atau pemberi" maxLength={150} />
        </div>
      )}
      <div>
        <ItemPicker items={items} value={itemId} onChange={setItemId} />
        <p className="mt-1 text-sm text-ink-600">Belum terdaftar? <Link href="/barang/baru" className="font-semibold text-pine-700 underline underline-offset-4">Tambah data barang</Link> dulu, lalu kembali ke sini.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={item ? `Jumlah (${item.unit})` : "Jumlah"} name="quantity" type="number" inputMode="numeric" min={1} defaultValue={line?.quantity} hint={line && `Catatan donasi: ${line.quantity} ${line.unit}`} required />
        <Select label="Lokasi" name="warehouseId" defaultValue="" required>
          <option value="">Pilih lokasi</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </Select>
        <Select label="Peruntukan" name="allocation" defaultValue={line ? "DONASI" : ""} required>
          <option value="">Pilih peruntukan</option>{Object.entries(ALLOCATION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select label="Kondisi" name="condition" defaultValue={line?.condition ?? "BAIK"}><option value="BAIK">Baik</option><option value="RUSAK">Rusak</option></Select>
        <Field label="Tanggal penerimaan" name="receivedAt" type="date" max={today} defaultValue={line?.receivedAt ?? today} required />
        {(item?.tracksExpiry || line?.expiresAt) && <Field label="Tanggal kedaluwarsa" name="expiresAt" type="date" defaultValue={line?.expiresAt} required={item?.tracksExpiry} />}
      </div>
      {item?.tracking === "ASET" && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Tahun pembelian" name="purchaseYear" type="number" inputMode="numeric" min={1950} max={Number(today.slice(0, 4))} defaultValue={today.slice(0, 4)} hint="Menjadi dua angka terakhir kode barang." required />
            <Field label="Harga per unit (opsional)" name="price" inputMode="numeric" placeholder="Rupiah" maxLength={20} />
          </div>
          <TextArea label="Nomor seri (opsional)" name="serials" hint="Satu nomor per baris. Kode tiap unit dibuat otomatis." />
        </>
      )}
      <div className="grid gap-5 sm:grid-cols-2"><FileField label="Foto barang (opsional)" name="foto" /><FileField label="Struk (opsional)" name="struk" pdf /></div>
      <TextArea label="Keterangan" name="note" maxLength={1000} hint={line ? "Wajib diisi jika jumlah berbeda dari catatan donasi." : "Opsional."} />
      <Submit>Simpan ke stok</Submit>
    </ActionForm>
  );
}
