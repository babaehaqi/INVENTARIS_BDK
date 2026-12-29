import type { Metadata } from "next";
import { OutgoingList } from "../_keluar/list";

export const metadata: Metadata = { title: "Peminjaman" };

export default async function Page({ searchParams }: PageProps<"/peminjaman">) {
  return <OutgoingList kind="PINJAM" params={await searchParams} />;
}
