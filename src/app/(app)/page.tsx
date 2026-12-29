import Link from "next/link";
import { ActivityList, CodeTag, PageHeader } from "@/components/ui";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { dashboard } from "@/services/activity";

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await dashboard(user);
  const stats = [
    ["Data aset", data.assets],
    ["Data barang habis pakai", data.consumables],
    ["Gudang aktif", data.warehouses],
  ] as const;
  return (
    <>
      <PageHeader title="Dashboard" note={`Selamat datang, ${user.name}.`}>
        {can(user, "barang.kelola") && <Link href="/barang/baru" className="btn btn-primary">Tambah barang</Link>}
      </PageHeader>
      <dl className="panel grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {stats.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 px-5 py-4 sm:block">
            <dt className="text-ink-600">{label}</dt>
            <dd className="text-3xl font-bold tabular-nums">{value.toLocaleString("id-ID")}</dd>
          </div>
        ))}
      </dl>
      <div className={`mt-6 grid items-start gap-6 ${data.recent ? "lg:grid-cols-2" : ""}`}>
        <section className="panel">
          <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Barang per kategori</h2>
          <ul className="divide-y divide-line">
            {data.categories.map((c) => (
              <li key={c.id}>
                <Link href={`/barang?kategori=${c.id}`} className="flex min-h-12 items-center gap-3 px-5 hover:bg-canvas">
                  <CodeTag>{c.code}</CodeTag><span className="flex-1">{c.name}</span>
                  <span className="font-semibold tabular-nums">{c._count.items}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {data.recent && (
          <section className="panel">
            <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Perubahan terbaru</h2>
            <ActivityList logs={data.recent} />
          </section>
        )}
      </div>
    </>
  );
}
