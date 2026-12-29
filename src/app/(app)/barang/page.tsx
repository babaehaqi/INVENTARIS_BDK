import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CodeTag, PageHeader, Pager } from "@/components/ui";
import { positiveInt, TRACKING_LABEL } from "@/lib/format";
import { classCode, pad } from "@/lib/item-code";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listItems } from "@/services/items";
import { categoryOptions } from "@/services/master";
import { findUnitByCode } from "@/services/units";

export const metadata: Metadata = { title: "Data barang" };

export default async function ItemsPage({ searchParams }: PageProps<"/barang">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const manage = can(user, "barang.kelola");
  const archived = manage && params.arsip === "1";
  // Kode yang diketik lengkap atau dipindai dari label langsung membuka unitnya.
  const unit = q && can(user, "stok.lihat") ? await findUnitByCode(user, q) : null;
  if (unit) redirect(`/unit/${unit}`);
  const categories = await categoryOptions(user);
  // "D" untuk seluruh klasifikasi, "D-06" untuk satu jenis.
  const [letter, number] = (typeof params.kelompok === "string" ? params.kelompok : "").split("-");
  const category = categories.find((c) => c.code === letter);
  const kind = category?.kinds.find((k) => k.number === Number(number));
  const group = category ? category.code + (kind ? `-${pad(kind.number)}` : "") : "";
  const { items, total, page, pages } = await listItems(user, { q, categoryId: category?.id, kindId: kind?.id, archived, page: positiveInt(params.hal) });
  const href = (next: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (group) s.set("kelompok", group);
    if (archived) s.set("arsip", "1");
    s.set("hal", String(next));
    return `/barang?${s}`;
  };
  const filtered = !!(q || group);
  return (
    <>
      <PageHeader title={archived ? "Arsip barang" : "Data barang"} note={`${total.toLocaleString("id-ID")} barang${filtered ? " cocok dengan pencarian" : ""}`}>
        {manage && <Link href={archived ? "/barang" : "/barang?arsip=1"} className="btn btn-quiet">{archived ? "Barang aktif" : "Lihat arsip"}</Link>}
        {manage && <Link href="/barang/baru" className="btn btn-primary">Tambah barang</Link>}
      </PageHeader>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        {archived && <input type="hidden" name="arsip" value="1" />}
        <input key={q} name="q" type="search" defaultValue={q} aria-label="Cari barang" placeholder="Cari nama, kode, atau nomor seri" className="control min-w-0 flex-1 basis-56" />
        <select key={group} name="kelompok" defaultValue={group} aria-label="Klasifikasi dan jenis" className="control sm:w-64">
          <option value="">Semua klasifikasi</option>
          {categories.map((c) => (
            <optgroup key={c.id} label={`${c.code} · ${c.name}`}>
              <option value={c.code}>Semua {c.name}</option>
              {c.kinds.map((k) => <option key={k.id} value={`${c.code}-${pad(k.number)}`}>{c.code}-{pad(k.number)} · {k.name}</option>)}
            </optgroup>
          ))}
        </select>
        <button className="btn btn-quiet">Cari</button>
      </form>
      <div className="panel overflow-hidden">
        {items.length ? (
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-line text-sm text-ink-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Barang</th>
                <th className="hidden px-3 py-3 font-semibold md:table-cell">Jenis</th>
                <th className="hidden px-3 py-3 font-semibold lg:table-cell">Pencatatan</th>
                <th className="px-5 py-3 text-right font-semibold">Tersedia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((i) => (
                <tr key={i.id} className="relative hover:bg-canvas">
                  <td className="px-5 py-3">
                    <Link href={`/barang/${i.id}`} className="font-semibold break-words after:absolute after:inset-0">{i.name}</Link>
                    <div className="mt-1"><CodeTag>{classCode(i.type)}</CodeTag></div>
                  </td>
                  <td className="hidden px-3 py-3 md:table-cell">{i.type.kind.name}<div className="text-sm text-ink-600">{i.type.name}</div></td>
                  <td className="hidden px-3 py-3 lg:table-cell">{TRACKING_LABEL[i.tracking]}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums"><strong className="font-semibold">{i.available.toLocaleString("id-ID")}</strong> {i.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="font-semibold">{filtered ? "Tidak ada barang yang cocok" : archived ? "Arsip masih kosong" : "Belum ada barang"}</p>
            <p className="mt-1 text-ink-600">{filtered ? "Coba kata kunci atau klasifikasi lain." : manage && !archived ? "Mulai dengan menambahkan barang pertama." : ""}</p>
          </div>
        )}
      </div>
      <Pager page={page} pages={pages} href={href} />
    </>
  );
}
