import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { isoDate, positiveInt } from "@/lib/format";
import { todayIso } from "@/lib/numbering";
import { requireUser } from "@/lib/session";
import { canEditDonation, getDonation } from "@/services/donations";
import { DonationForm } from "../../donation-form";

export const metadata: Metadata = { title: "Perbaiki donasi" };

export default async function EditDonationPage({ params }: PageProps<"/donasi/[id]/ubah">) {
  const user = await requireUser("donasi.input");
  const id = positiveInt((await params).id);
  const d = id ? await getDonation(user, id) : null;
  if (!d) notFound();
  if (!canEditDonation(user, d)) redirect(`/donasi/${d.id}`);
  return (
    <div className="max-w-5xl">
      <PageHeader title="Perbaiki donasi" note={d.rejectReason ? `Alasan penolakan: ${d.rejectReason}` : d.number} />
      <div className="panel p-5 sm:p-6">
        <DonationForm today={todayIso()} donation={{
          id: d.id, donorName: d.donorName, donorPhone: d.donorPhone, arrivedAt: isoDate(d.arrivedAt), note: d.note, files: d.attachments.length,
          lines: d.lines.map((l) => ({ name: l.name, quantity: l.quantity, unit: l.unit, condition: l.condition, expiresAt: isoDate(l.expiresAt) })),
        }} />
      </div>
    </div>
  );
}
