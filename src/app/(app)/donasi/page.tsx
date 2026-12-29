import type { Metadata } from "next";
import Link from "next/link";
import { DonationStatus } from "@/generated/prisma/enums";
import { PageHeader, Pager, Status, StatusFilter } from "@/components/ui";
import { DONATION_STATUS, formatDate, positiveInt } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { listDonations } from "@/services/donations";

export const metadata: Metadata = { title: "Donasi" };

export default async function DonationsPage({ searchParams }: PageProps<"/donasi">) {
  const user = await requireUser("donasi.lihat");
  const params = await searchParams;
  const status = Object.values(DonationStatus).find((s) => s === params.status);
  const { rows, total, page, pages } = await listDonations(user, status, positiveInt(params.hal));
  return (
    <>
      <PageHeader title="Donasi" note={can(user, "donasi.lihatSemua") ? `${total} donasi` : `${total} donasi yang Anda input`}>
        {can(user, "donasi.input") && <Link href="/donasi/baru" className="btn btn-primary">Input donasi</Link>}
      </PageHeader>
      <StatusFilter base="/donasi" labels={DONATION_STATUS} current={status} />
      <ul className="panel divide-y divide-line">
        {rows.map((d) => {
          const expiry = d.lines.map((l) => l.expiresAt).filter((x) => x !== null).sort((a, b) => a.getTime() - b.getTime())[0];
          return (
            <li key={d.id}>
              <Link href={`/donasi/${d.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5 hover:bg-canvas">
                <span className="min-w-0">
                  <strong className="font-semibold break-words">{d.donorName}</strong>
                  <span className="block text-sm break-words text-ink-600">{d.lines.map((l) => `${l.name} ${l.quantity} ${l.unit}`).slice(0, 3).join(", ")}{d.lines.length > 3 && `, dan ${d.lines.length - 3} lainnya`}</span>
                  <span className="block text-sm text-ink-600">{d.number} · {formatDate(d.arrivedAt)} · {d.createdBy.name}{expiry && d.status !== "SELESAI" && ` · Kedaluwarsa terdekat ${formatDate(expiry)}`}</span>
                </span>
                <Status value={d.status} labels={DONATION_STATUS} />
              </Link>
            </li>
          );
        })}
        {!rows.length && <li className="px-5 py-12 text-center text-ink-600">{status ? "Tidak ada donasi dengan status ini." : "Belum ada donasi."}</li>}
      </ul>
      <Pager page={page} pages={pages} href={(p) => `/donasi?${status ? `status=${status}&` : ""}hal=${p}`} />
    </>
  );
}
