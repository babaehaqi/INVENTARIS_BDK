import type { Metadata } from "next";
import { ActivityList, PageHeader, Pager } from "@/components/ui";
import { positiveInt } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { listActivity } from "@/services/activity";

export const metadata: Metadata = { title: "Riwayat aktivitas" };

export default async function ActivityPage({ searchParams }: PageProps<"/aktivitas">) {
  const user = await requireUser("aktivitas.lihat");
  const { logs, page, pages, total } = await listActivity(user, positiveInt((await searchParams).hal));
  return (
    <>
      <PageHeader title="Riwayat aktivitas" note={`${total.toLocaleString("id-ID")} catatan. Riwayat tidak bisa diubah atau dihapus dari sistem.`} />
      <div className="panel"><ActivityList logs={logs} /></div>
      <Pager page={page} pages={pages} href={(p) => `/aktivitas?hal=${p}`} />
    </>
  );
}
