import type { Metadata } from "next";
import { NewOutgoing } from "../../_keluar/new";

export const metadata: Metadata = { title: "Ajukan peminjaman" };

export default function Page() {
  return <NewOutgoing loan={true} />;
}
