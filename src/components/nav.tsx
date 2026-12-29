"use client";

import { Boxes, Gift, Handshake, History, LayoutDashboard, MapPin, Menu, PackageMinus, PackagePlus, Tags, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

const ICONS = { dashboard: LayoutDashboard, barang: Boxes, klasifikasi: Tags, lokasi: MapPin, pengguna: Users, aktivitas: History, donasi: Gift, penerimaan: PackagePlus, pengeluaran: PackageMinus, peminjaman: Handshake };
export type NavLink = { href: string; label: string; icon: keyof typeof ICONS };

export function Nav({ links, footer }: { links: NavLink[]; footer: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <aside className="bg-pine-950 text-pine-100 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col print:hidden">
      <div className="flex h-16 items-center justify-between px-5">
        <Link href="/" className="text-lg font-bold text-white" onClick={() => setOpen(false)}>Inventaris Yayasan</Link>
        <button type="button" className="-mr-2 grid size-11 place-items-center rounded-lg lg:hidden" aria-expanded={open} aria-controls="menu" aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <div id="menu" className={`${open ? "flex" : "hidden"} flex-1 flex-col justify-between gap-6 overflow-y-auto px-3 pb-4 lg:flex`}>
        <nav aria-label="Menu utama" className="space-y-1">
          {links.map(({ href, label, icon }) => {
            const Icon = ICONS[icon];
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] ${active ? "bg-pine-800 font-semibold text-white" : "hover:bg-pine-900"}`}>
                <Icon size={19} aria-hidden />{label}
              </Link>
            );
          })}
        </nav>
        {footer}
      </div>
    </aside>
  );
}
