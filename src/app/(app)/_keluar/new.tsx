import { PageHeader } from "@/components/ui";
import { todayIso } from "@/lib/numbering";
import { requireUser } from "@/lib/session";
import { stockSources } from "@/services/stock";
import { RequestForm } from "./request-form";

export async function NewOutgoing({ loan }: { loan: boolean }) {
  const user = await requireUser("stok.kelola");
  const items = await stockSources(user);
  return (
    <div className="max-w-3xl">
      <PageHeader title={loan ? "Ajukan peminjaman" : "Ajukan pengeluaran"} note="Stok baru berkurang setelah pimpinan menyetujui dan barang diserahkan." />
      <div className="panel p-5 sm:p-6">
        {items.length ? <RequestForm loan={loan} items={items} today={todayIso()} /> : <p>Belum ada stok yang tersedia. Catat barang masuk terlebih dahulu.</p>}
      </div>
    </div>
  );
}
