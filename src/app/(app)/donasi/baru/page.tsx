import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { todayIso } from "@/lib/numbering";
import { requireUser } from "@/lib/session";
import { DonationForm } from "../donation-form";

export const metadata: Metadata = { title: "Input donasi" };

export default async function NewDonationPage() {
  await requireUser("donasi.input");
  return (
    <div className="max-w-5xl">
      <PageHeader title="Input donasi" note="Bendahara akan memeriksa donasi ini sebelum barang masuk ke stok." />
      <div className="panel p-5 sm:p-6"><DonationForm today={todayIso()} /></div>
    </div>
  );
}
