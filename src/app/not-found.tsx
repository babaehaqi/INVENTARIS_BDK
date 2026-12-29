import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-5 py-24">
      <h1 className="text-2xl font-bold">Data tidak ditemukan</h1>
      <p className="mt-2 mb-6 text-ink-600">Data mungkin sudah diarsipkan atau alamatnya keliru.</p>
      <Link href="/" className="btn btn-primary">Kembali ke dashboard</Link>
    </main>
  );
}
