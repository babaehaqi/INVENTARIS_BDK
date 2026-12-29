import type { Metadata } from "next";
import { OutgoingList } from "../_keluar/list";

export const metadata: Metadata = { title: "Pengeluaran" };

export default async function Page({ searchParams }: PageProps<"/pengeluaran">) {
  return <OutgoingList kind="KELUAR" params={await searchParams} />;
}
