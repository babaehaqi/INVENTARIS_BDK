"use client";

import { useState } from "react";
import { Field, Select } from "./form";

type Option = { id: number; name: string; type: { name: string } };

/** Daftar barang bisa ratusan, jadi pilihannya disaring dulu dengan kata kunci. */
export function ItemPicker({ items, value, onChange }: { items: Option[]; value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => String(i.id) === value || words.every((w) => `${i.name} ${i.type.name}`.toLowerCase().includes(w)));
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Cari barang" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik sebagian nama" hint={q ? `${shown.length} barang ditemukan` : undefined}
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} name="_cari" />
      <Select label="Barang" name="itemId" value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Pilih barang</option>
        {shown.map((i) => <option key={i.id} value={i.id}>{i.name}{i.type.name.toLowerCase() !== i.name.toLowerCase() && ` (${i.type.name})`}</option>)}
      </Select>
    </div>
  );
}
