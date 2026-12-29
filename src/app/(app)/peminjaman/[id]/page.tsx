import type { Metadata } from "next";
import { OutgoingDetail } from "../../_keluar/detail";

export const metadata: Metadata = { title: "Detail peminjaman" };

export default async function Page({ params }: PageProps<"/peminjaman/[id]">) {
  return <OutgoingDetail kind="PINJAM" rawId={(await params).id} />;
}
