import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { Nav, type NavLink } from "@/components/nav";
import { can, ROLE_LABEL, type Permission } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

const LINKS: (NavLink & { permission: Permission })[] = [
  { href: "/", label: "Dashboard", icon: "dashboard", permission: "barang.lihat" },
  { href: "/barang", label: "Data barang", icon: "barang", permission: "barang.lihat" },
  { href: "/donasi", label: "Donasi", icon: "donasi", permission: "donasi.lihat" },
  { href: "/penerimaan", label: "Penerimaan", icon: "penerimaan", permission: "stok.lihat" },
  { href: "/pengeluaran", label: "Pengeluaran", icon: "pengeluaran", permission: "stok.lihat" },
  { href: "/peminjaman", label: "Peminjaman", icon: "peminjaman", permission: "stok.lihat" },
  { href: "/klasifikasi", label: "Klasifikasi", icon: "klasifikasi", permission: "master.lihat" },
  { href: "/lokasi", label: "Lokasi", icon: "lokasi", permission: "master.lihat" },
  { href: "/pengguna", label: "Pengguna", icon: "pengguna", permission: "pengguna.kelola" },
  { href: "/aktivitas", label: "Riwayat aktivitas", icon: "aktivitas", permission: "aktivitas.lihat" },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const links = LINKS.filter((l) => can(user, l.permission)).map(({ href, label, icon }) => ({ href, label, icon }));
  return (
    <div className="lg:flex print:block">
      <Nav
        links={links}
        footer={
          <div className="border-t border-pine-800 px-3 pt-4 text-sm">
            <p className="font-semibold break-words text-white">{user.name}</p>
            <p>{ROLE_LABEL[user.role]}</p>
            <div className="mt-2 flex flex-wrap gap-x-4">
              <Link href="/ganti-sandi" className="inline-flex min-h-11 items-center underline underline-offset-4">Ganti kata sandi</Link>
              <form action={logoutAction}><button className="min-h-11 underline underline-offset-4">Keluar</button></form>
            </div>
          </div>
        }
      />
      <main className="min-w-0 flex-1 px-4 print:p-0 py-7 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
