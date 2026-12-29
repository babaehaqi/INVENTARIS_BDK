import type { Metadata } from "next";
import { OutgoingDetail } from "../../_keluar/detail";

export const metadata: Metadata = { title: "Detail pengeluaran" };

export default async function Page({ params }: PageProps<"/pengeluaran/[id]">) {
  return <OutgoingDetail kind="KELUAR" rawId={(await params).id} />;
}
