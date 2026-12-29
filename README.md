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

- Donasi: relawan menginput, bendahara memverifikasi, inventaris atau sekretariat mencatat penerimaan.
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

## Kode barang

Format: `D-06.06.01.0019.21` = klasifikasi-jenis.tipe.lokasi.nomor urut.tahun pembelian. Daftar resminya ada di `prisma/klasifikasi.ts`. Nomor urut berlaku untuk semua barang dan tidak pernah dipakai ulang.

Mengisi data awal dari Excel (hanya bisa saat belum ada stok):

```powershell
npm run impor:yb3 -- "C:/lokasi/Inventaris YB3.xlsx"
npm run impor:yb3 -- "C:/lokasi/Inventaris YB3.xlsx" --simpan
```

Perintah pertama hanya memeriksa dan menulis laporan ke `data/impor/`. Folder `data/` tidak ikut ke GitHub.
