import type { Metadata } from "next";
import Link from "next/link";
import { CodeTag, PageHeader, Pager } from "@/components/ui";
import { positiveInt, TRACKING_LABEL } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listItems } from "@/services/items";
import { categoryOptions } from "@/services/master";

export const metadata: Metadata = { title: "Data barang" };

export default async function ItemsPage({ searchParams }: PageProps<"/barang">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const categoryId = positiveInt(params.kategori);
  const manage = can(user, "barang.kelola");
  const archived = manage && params.arsip === "1";
  const [{ items, total, page, pages }, categories] = await Promise.all([
    listItems(user, { q, categoryId, archived, page: positiveInt(params.hal) }),
    categoryOptions(user),
  ]);
  const href = (next: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (categoryId) s.set("kategori", String(categoryId));
    if (archived) s.set("arsip", "1");
    s.set("hal", String(next));
    return `/barang?${s}`;
  };
  const filtered = !!(q || categoryId);
  return (
    <>
      <PageHeader title={archived ? "Arsip barang" : "Data barang"} note={`${total.toLocaleString("id-ID")} barang${filtered ? " cocok dengan pencarian" : ""}`}>
        {manage && <Link href={archived ? "/barang" : "/barang?arsip=1"} className="btn btn-quiet">{archived ? "Barang aktif" : "Lihat arsip"}</Link>}
        {manage && <Link href="/barang/baru" className="btn btn-primary">Tambah barang</Link>}
      </PageHeader>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        {archived && <input type="hidden" name="arsip" value="1" />}
        <input key={q} name="q" type="search" defaultValue={q} aria-label="Cari barang" placeholder="Cari nama, kode, atau merek" className="control min-w-0 flex-1 basis-56" />
        <select key={categoryId ?? 0} name="kategori" defaultValue={categoryId ?? ""} aria-label="Kategori" className="control sm:w-52">
          <option value="">Semua kategori</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
        </select>
        <button className="btn btn-quiet">Cari</button>
      </form>
      <div className="panel overflow-hidden">
        {items.length ? (
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-line text-sm text-ink-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Barang</th>
                <th className="hidden px-3 py-3 font-semibold md:table-cell">Kategori</th>
                <th className="hidden px-3 py-3 font-semibold lg:table-cell">Pencatatan</th>
                <th className="px-5 py-3 text-right font-semibold">Tersedia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((i) => (
                <tr key={i.id} className="relative hover:bg-canvas">
                  <td className="px-5 py-3">
                    <Link href={`/barang/${i.id}`} className="font-semibold break-words after:absolute after:inset-0">{i.name}</Link>
                    <div className="mt-1"><CodeTag>{i.code}</CodeTag></div>
                  </td>
                  <td className="hidden px-3 py-3 md:table-cell">{i.category.name}<div className="text-sm text-ink-600">{i.type.name}</div></td>
                  <td className="hidden px-3 py-3 lg:table-cell">{TRACKING_LABEL[i.tracking]}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums"><strong className="font-semibold">{i.available.toLocaleString("id-ID")}</strong> {i.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="font-semibold">{filtered ? "Tidak ada barang yang cocok" : archived ? "Arsip masih kosong" : "Belum ada barang"}</p>
            <p className="mt-1 text-ink-600">{filtered ? "Coba kata kunci atau kategori lain." : manage && !archived ? "Mulai dengan menambahkan barang pertama." : ""}</p>
          </div>
        )}
      </div>
      <Pager page={page} pages={pages} href={href} />
    </>
  );
}
