/**
 * Susunan resmi dari "Sistem Penomoran Inventaris YB3".
 * Urutan di dalam daftar adalah nomor tipenya; null berarti nomor itu memang kosong.
 * Tipe setelah tanda (+) berasal dari data Excel dan belum tercantum di PDF.
 */
type Kinds = Record<number, [name: string, types: (string | null)[]]>;

const list = (names: string) => names.split("|").map((n) => n.trim() || null);

export const KLASIFIKASI: Record<string, { name: string; kinds: Kinds }> = {
  A: { name: "Tanah", kinds: { 1: ["Tanah Aset", ["Tanah Aset"]], 2: ["Tanah Wakaf", [null, "Tanah Wakaf"]] } },
  B: { name: "Bangunan", kinds: { 1: ["Rumah", list("Rumah Beli|Rumah Hibah|Rumah Sewa")], 2: ["Ruko", []] } },
  C: { name: "Kendaraan", kinds: { 1: ["Roda 2", list("Motor|Sepeda|Sepeda Anak")], 2: ["Roda 4", list("Mobil|Pick Up|Mini Bus")] } },
  D: {
    name: "Kantor",
    kinds: {
      1: ["Elektronik", list("Televisi|AC|Kulkas|Telepon|Kipas|Kabel dan Colokan|Kabel Roll|Kabel|Dispenser|Remote AC|Wifi|Antena TV|Lampu|Kipas Baling-baling|Remote TV")],
      2: ["Furniture", [
        ...list("Kursi Kantor Roda|Meja Kantor|Lemari Brankas|Lemari Baju|Ranjang Tidur|Lemari Buku|Meja Custom|Rak Sepatu|Lemari Kayu dan Kaca|Lemari Besi|Kursi Meja Kuliah|Meja Meeting"),
        ...list("Sofa Kayu|Sofa Letter L|Meja Kayu Panjang|Rak Lemari Kayu|Lemari Display|Kursi Plastik|Kursi Lipat Besi|Lemari Loker|Meja Kecil Custom Kayu|Kursi Kantor|Bufet/Laci|Rak Buku Kecil"),
        /* + */ ...list("Lemari Berkas Portabel|Meja Pingpong"),
      ]],
      3: ["Komputer", list("CPU Kantor|Mouse|Monitor Kantor|Keyboard|Kabel Komputer|Printer|Hard Disk Eksternal")],
      4: ["ATK", list("Kalkulator|Brankas Mini|Bantex|Tape Cutter|Box Alat Tulis|Nomerator|Stempel Plastik|Stempel Kayu" + /* + */ "|Stempel Kayu Kurban")],
      5: ["Properti Event", list("Rompi|Standing Banner|Papan Panggung|Pita|Thermogun|Timbangan|Stapler Tembak|Kain Putih|Taplak Meja|Matras Medis|Tiang Pita")],
      6: ["Perlengkapan Kantor", [
        ...list("Kotak P3K|Jam Dinding|Pigura|Ember|Pajangan Motivasi|Kasur|Finger Print|Sajadah Anak|Jet Pump|Tangga|Tote Bag|Mukena|Tas Anak|Boneka|Tikar Kayu|Tikar Gulung Hijau|Toren|Tempat Payung"),
        ...list("Tempat Sampah Plastik|Tangga Besi|Papan Display Kayu|Papan Tulis Kecil Informasi|Box Tisu|Toples Kecil|Toples Besar|Meja Pingpong|Net Pingpong|Bola Pingpong|Karpet Permadani Besar"),
        ...list("Karpet Permadani Kecil|Cermin|Papan Tulis Ruangan|Meja Belajar|Serokan Sampah|Tikar Gulung Anyam|Kipas Baling-baling" + /* + */ "|Rak Sepatu Besi"),
      ]],
      7: ["Inventaris TK", [
        ...list("Avamet|Counter Box|Mainan Anak|Ayunan|Sepeda Anak|Sandal Jepit Anak|Rak Sepatu|Papan Tulis|Papan Mading|Kipas Angin|Lemari Plastik|Meja Lipat Kayu|Bel|Boneka|Tumbler|Topi Anak"),
        ...list("Aksesoris Anak|Kotak Makan|Tas Dewasa|Tas Anak|Buku Aktivitas|ATK|Pouch|Celengan|APE|Perosotan|Puteran|Box Storage"),
        /* + */ ...list("|Bantal Guling Kecil|Laci Plastik|Kursi Anak TK|Meja Setengah Lingkaran Anak|Perosotan dan Ayunan Plastik|Rantai Mainan Outdoor|Flash Disk|Tempat Sampah Injak Besar|Jam Dinding Hitam"),
      ]],
      8: ["Inventaris Bank Sampah", list("Timbangan Bank Sampah|Rak Sampah Anorganik|Sarung Tangan|Celemek|Banner|Tiang X Banner")],
      9: ["Inventaris Bimbel", list("Papan Tulis Kayu Besar|Papan Tulis Elektrik Besar|Meja Kayu Kecil|Krayon|Kartu Flash Card|Spanduk|Banner|Tiang Banner|Meja Lipat Kayu Kecil|Tempat Pensil|Banner Kaki 3|Rak Buku Portabel|Papan Tulis Kecil|Papan Tulis Sedang")],
      10: ["Inventaris Asrama", list("Bantal|Seprai|Papan Tulis Kayu Kecil|Sarung Bantal|Sarung Guling|Guling|Cermin Kecil|Papan Tulis Kecil")],
      11: ["Peralatan Dapur", list("Serbet|Kitchen Brush|Korentang|Kompor dan Selang|Kotak Nasi|Gelas Besar|Cangkir Beling Kecil|Tutup Gelas Stainless|Tutup Tatakan Gelas Melamin|Meja Makan Kayu|Meja Kayu Kecil|Coffee Maker|Mangkuk Kaca Besar|Pompa Galon|Magic Jar")],
      12: ["Perlengkapan Kendaraan", list("Cover Body Mobil|Kunci Setir Mobil")],
      13: ["Inventaris Taman Baca", list("Lemari Buku 1|Lemari Buku 2")],
      /* + Seluruh jenis 14 berasal dari data Excel. */
      14: ["Inventaris Asrama 2", [
        ...list("Kontainer|Seprai Kasur Kecil|Kasur Busa Kecil|Teko Plastik|Termos|Centong Nasi|Centong Sayur|Nampan Plastik Kecil|Baskom Plastik Besar|Sendok|Serbet|Gayung|Baskom Stainless Kecil|Baskom Stainless Besar"),
        ...list("Sapu Kecil|Kuda-kudaan Plastik|Garpu|Sikat Kamar Mandi|Kemoceng|Wallpaper Foam|Gorden|Tempat Sampah|Jam Dinding|CCTV|Loker|Kotak P3K|Pewangi Ruangan|Cermin Tempel Tembok|Lemari Plastik|Stiker Tembok"),
        ...list("Container Solasi|Spidol|Stapler||Guling Anak|Buku Besar Tebal|Buku Besar Kecil|Karpet Puzzle|Clear Holder|Pel Putar|Sisir|Lap Tangan|Jemuran Handuk|Piring Plastik Kecil|Mangkuk Melamin Sedang"),
        ...list("Mangkuk Melamin Kecil|Selimut|||Termometer|Cangkir Melamin|Piring Melamin|Piring Plastik Kecil 2|Besi Gorden"),
      ]],
    },
  },
  E: {
    name: "Multimedia",
    kinds: {
      1: ["Audio", list("Microphone|Stand Microphone|Mixer|Sound Portable|Sound Besar")],
      2: ["Visual", list("Kamera DSLR|Kamera Mirrorless|Infocus")],
      3: ["Audio Visual", list("Laptop|Smartphone" + /* + */ "|Notebook")],
      4: ["Tools", list("Kabel Infocus|Baterai LP|Mic on Camera|Stabilizer|Tripod Weifeng|Memory Card|Tas Kamera|Kabel Sound|Soft Case HP|Layar Proyektor|Lensa Kamera|Tempat Hard Disk|Colokan Proyektor|Kabel Laptop|Bracket TV")],
    },
  },
  F: { name: "Logistik", kinds: { 1: ["Sembako", ["Umum"]], 2: ["Habis Pakai Lainnya", ["Umum"]] } },
};

export const LOKASI = [
  { code: "01", name: "Pusat", address: "Tangerang Selatan" },
  { code: "02", name: "Cabang Cikuya", address: "Solear" },
];
