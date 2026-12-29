# Inventaris Yayasan

Next.js + TypeScript, Prisma, dan MySQL (Laragon).

## Menjalankan pertama kali

1. Jalankan MySQL dari Laragon, lalu buat database `inventaris`.
2. Salin `.env.example` menjadi `.env` dan isi `SEED_ADMIN_PASSWORD`.
3. Jalankan:

```
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Buka http://localhost:3000 dan masuk dengan `SEED_ADMIN_EMAIL` dan `SEED_ADMIN_PASSWORD`. Kata sandi wajib diganti saat pertama masuk.

## Perintah lain

- `npm test`: tes otomatis. Butuh database `inventaris_test` yang sudah dimigrasi; isinya dihapus setiap tes berjalan.
- `npm run typecheck`: pemeriksaan tipe.
- `npm run build` lalu `npm start`: mode produksi. Isi `COOKIE_SECURE=true` jika memakai HTTPS.

Migrasi database uji (PowerShell):

```
$env:DATABASE_URL="mysql://root@127.0.0.1:3306/inventaris_test"; npm run db:migrate; Remove-Item Env:DATABASE_URL
```

## Alur stok

- Donasi: relawan menginput, bendahara memverifikasi, inventaris atau sekretariat menerima ke gudang.
- Pengeluaran dan peminjaman: inventaris atau sekretariat mengajukan, pimpinan menyetujui, lalu barang diserahkan.
- Stok hanya berubah lewat `move()` di `src/services/stock.ts`, yang sekaligus menulis riwayat stok.

## Cadangan data

Cadangkan database `inventaris` **dan** folder `storage/uploads` (foto dan struk).

## Struktur

- `prisma/schema.prisma`: struktur database
- `src/lib/permissions.ts`: aturan hak akses
- `src/services/`: aturan bisnis; setiap fungsi memeriksa hak akses dan mencatat aktivitas
- `src/app/`: halaman dan server action
- `tests/`: tes otomatis
