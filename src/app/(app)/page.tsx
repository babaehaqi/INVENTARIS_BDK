import Link from "next/link";
import { ActivityList, CodeTag, PageHeader } from "@/components/ui";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/format";
import { dashboard } from "@/services/activity";
import { pendingTasks } from "@/services/outgoing";
import { expiringLots } from "@/services/stock";

export default async function DashboardPage() {
  const user = await requireUser();
  const [data, tasks, expiring] = await Promise.all([dashboard(user), pendingTasks(user), can(user, "stok.lihat") ? expiringLots(user) : []]);
  const stats = [
    ["Unit aset", data.assets],
    ["Unit sedang dipinjam", data.borrowed],
    ["Jenis barang habis pakai", data.consumables],
  ] as const;
  return (
    <>
      <PageHeader title="Dashboard" note={`Selamat datang, ${user.name}.`}>
        {can(user, "donasi.input") && <Link href="/donasi/baru" className="btn btn-primary">Input donasi</Link>}
      </PageHeader>
      {tasks.length > 0 && (
        <section className="mb-6 rounded-xl border border-tag-300 bg-tag-50">
          <h2 className="px-5 pt-4 pb-2 text-lg font-bold">Perlu ditindak</h2>
          <ul className="pb-2">
            {tasks.map((t) => (
              <li key={t.href}><Link href={t.href} className="flex min-h-11 items-center justify-between gap-4 px-5 hover:underline"><span>{t.label}</span><strong className="tabular-nums">{t.count}</strong></Link></li>
            ))}
          </ul>
        </section>
      )}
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
          <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Aset per klasifikasi</h2>
          <ul className="divide-y divide-line">
            {data.categories.map((c) => (
              <li key={c.id}>
                <Link href={`/barang?kelompok=${c.code}`} className="flex min-h-12 items-center gap-3 px-5 hover:bg-canvas">
                  <CodeTag>{c.code}</CodeTag><span className="flex-1">{c.name}</span>
                  <span className="font-semibold tabular-nums">{c.units.toLocaleString("id-ID")} unit</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {expiring.length > 0 && (
          <section className="panel">
            <h2 className="border-b border-line px-5 py-4 text-lg font-bold">Kedaluwarsa dalam 30 hari</h2>
            <ul className="divide-y divide-line">
              {expiring.map((l) => (
                <li key={l.id}>
                  <Link href={`/barang/${l.item.id}`} className="flex justify-between gap-4 px-5 py-3 hover:bg-canvas">
                    <span>{l.item.name}<span className="block text-sm text-ink-600">{l.onHand} {l.item.unit} di {l.warehouse.name}</span></span>
                    <span className="whitespace-nowrap">{formatDate(l.expiresAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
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
