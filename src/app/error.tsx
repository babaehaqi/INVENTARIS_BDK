"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-24">
      <h1 className="text-2xl font-bold">Halaman gagal dimuat</h1>
      <p className="mt-2 mb-6 text-ink-600">Pastikan MySQL di Laragon sedang berjalan, lalu coba lagi.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>Coba lagi</button>
    </main>
  );
}
