# Rencana backend dan API · belum ada penyedia yang dipilih

[Indeks](README.md) · [Evaluasi penyedia dan email](API-RISET.md) · [Validasi](VALIDASI.md)

**Keputusan saat ini.** Desain dan spesifikasi berjalan dengan contoh sintetis. Pemilihan penyedia dilakukan per kebutuhan setelah ada bukti. Respons email tim IslamHouse masih ditunggu. Tidak ada kontrak kemitraan, integrasi baru, kredensial, ataupun penetapan produk penyedia dari dokumen ini.

## 1. Batas tanggung jawab

Aplikasi melayani pengalaman pribadi. Semua path di bawah ialah rancangan kontrak internal untuk klien Teman Ramadhan. Akses tamu ke jadwal tidak memberi hak untuk menyediakan ulang API pihak ketiga kepada developer lain. Gunakan route yang menerima parameter terbatas. Hindari proxy yang meneruskan URL atau nama endpoint arbitrer.

Production · target untuk dievaluasi

```ts
Browser / PWA
  → Hari Ini
    → Penyimpanan jadwal publik yang tervalidasi
    → API internal
      → Adapter wilayah, kalender dan waktu
        → Sumber tervalidasi untuk kebutuhan tersebut
  → Pembaca
    → Indeks edisi dan bagian bacaan berizin
  → Catatan dan Perjalanan
    → Penyimpanan privat lokal per identitas
      → Sinkronisasi akun bila pengguna masuk
        → Pemeriksaan sesi, pemilik, versi dan operasi
          → Penyimpanan privat server
```

Tests · target

```ts
Browser uji
  → Alur pengguna yang sama
    → Jam dan zona terkendali
    → Penyimpanan lokal terisolasi
    → API internal
      → Respons sintetis atau sampel berizin
      → Dua sesi uji dan basis data sementara
```

Tamu harus dapat mencatat tanpa server. Waktu dihitung di perangkat dari jadwal valid, tanpa permintaan per detik. Jangan mengirim jurnal, identitas akun atau alasan tidak berpuasa ke penyedia jadwal dan konten.

## 2. Audit integrasi yang ada

| Area | Bukti lokal | Yang harus dibuktikan sebelum penggantian |
|---|---|---|
| Quran, tafsir, doa | [equran.ts](../src/lib/api/equran.ts) memakai surat, tafsir dan doa lewat [equran-proxy](../supabase/functions/equran-proxy/index.ts) | Cocokkan nomor ayat, penanda, edisi, bahasa, hak cache dan respons gagal. Pisahkan teks Arab dari terjemahan. |
| Wilayah dan jadwal | Klien yang sama memanggil shalat/provinsi, shalat/kabkota, shalat dan imsakiyah. [Catatan lama](API_DOCUMENTATION.md) memuat contoh historis. | Ulangi uji metode HTTP, versi, bentuk tanggal, nama kota dan zona untuk penyedia dan proxy secara terpisah. POST lokal dan laporan GET lama belum membuktikan kontrak terbaru. |
| Jam di UI | [prayer-times.ts](../src/lib/prayer-times.ts) memuat pilihan Jakarta, baris pertama dan jam rata-rata. Dipakai [kartu waktu](../src/components/dashboard/PrayerTimesCard.tsx) dan [pengingat](../src/components/dashboard/RemindersBanner.tsx). | Hilangkan seluruh jalur yang memberi jam kota atau tanggal lain saat implementasi. Uji juga [imsakiyah](../src/components/dashboard/ImsakiyahCard.tsx). |
| Dzikir dan hadis | [muslim-data.ts](../src/lib/api/muslim-data.ts) mengakses /api-muslim/v1/dzikir dan /hadits. [Vite](../vite.config.ts) memuat proxy pengembangan. | Verifikasi routing produksi, asal naskah, atribusi dan pemetaan petang ke sore. Jangan menganggap proxy dev tersedia di Cloudflare. |
| Identitas dan progres | [useAuth](../src/hooks/useAuth.tsx), [useFastingLog](../src/hooks/useFastingLog.ts), [useRamadanGoals](../src/hooks/useRamadanGoals.ts) dan [migration lama](../supabase/migrations/) | Periksa hubungan ID akun Google, pemilik, kebijakan baris, rentang data, penanda dan target tanpa musim. |
| Antrean dan rekap | [offline-sync](../src/lib/offline-sync.ts) memangkas antrean di atas 500 sesudah pemadatan. [Statistik](../src/pages/StatsPage.tsx) menghitung semua log yang diterimanya. | Uji perubahan unik ke-501, kegagalan berulang, pergantian akun, pemulihan, serta dua musim dalam satu akun. Ini risiko dari pembacaan kode, belum hasil reproduksi produksi. |

## 3. Kontrak usulan versi pertama

Awalan /api/v1. Usulan ini mendeskripsikan keluaran yang diperlukan desain. Boleh digabung atau dilayani lokal jika kontrak tetap terbukti. Belum ada endpoint baru yang aktif.

| Operasi | Masukan minimum | Keluaran minimum dan penanganan batas |
|---|---|---|
| GET /locations | kueri dan negara opsional | ID stabil, label kota, wilayah, negara, zona IANA. Bila ambigu tampilkan pilihan, jangan auto-pilih kota bernama sama. |
| GET /seasons | wilayah dan hari lokal | ID musim, tanggal mulai, akhir bila diketahui, status perkiraan/terkonfirmasi, otoritas dan revisi. Jika akhir belum pasti jangan membuka rekap final. |
| GET /schedules | ID kota, bulan, tahun, metode tervalidasi | Baris per tanggal lokal, zona, sumber, revisi, jam tiap peristiwa dan waktu pengambilan. Imsak boleh tidak tersedia. Hitung waktu terdekat dengan hari berikutnya bila diperlukan. |
| GET /editions | bahasa, jenis materi | ID, judul, penerbit, penerjemah jika tersedia, versi, rujukan, hak tampil/cache dan status tersedia. |
| GET /quran/index | edisi | Daftar surah, rentang juz, ID ayat stabil. Pencarian lokal untuk nama dan nomor. |
| GET /quran/passages | edisi, awal dan akhir terbatas | ID ayat, teks asli, terjemahan terpisah dan atribusi. Hilangnya terjemahan tidak boleh memasangkan ayat lain. |
| GET /resources | jenis, bahasa, halaman | Bersyarat untuk doa, dzikir, hadis, tafsir, audio. Referensi sumber dan lisensi per item. Media gagal tidak boleh menutup pembaca. |
| GET /me | sesi | Identitas minimal dan preferensi. Tanpa sesi, lanjut sebagai tamu secara eksplisit. |
| POST /me/sync | daftar operasi ber-ID unik, versi dasar dan perubahan | Hasil per operasi, versi baru, konflik atau penolakan. Identitas pemilik hanya dari sesi. Jangan hapus operasi lokal sebelum konfirmasi spesifik. |
| GET /me/changes | cursor akun, batas halaman | Perubahan, penanda hapus, cursor berikutnya. Cursor kedaluwarsa memicu rekonsiliasi tanpa membuang tulisan belum terkirim. |
| GET /me/export | sesi yang diverifikasi kembali | Arsip privat terstruktur dengan musim, tanggal dan versi, tanpa URL publik permanen. Ekspor tamu berasal dari perangkat. |
| DELETE /me | verifikasi ulang dan konfirmasi dampak | Status penghapusan dan pencabutan sesi. Tentukan retensi backup sebelum layanan menerima data nyata. |

Login Google, callback dan logout mengikuti solusi identitas yang dipilih di fase 03. Jangan menambahkan sistem sandi atau autentikasi sendiri. Agregasi Wrapped dihitung dari data musim yang dipilih. Endpoint khusus hanya bila pengukuran menunjukkan kebutuhan.

## 4. Aturan yang tidak boleh bergantung pada penyedia

- **Jadwal.** Verifikasi format, kota, tanggal lengkap, zona, metode dan peristiwa yang diperlukan. Jam dinding tanpa zona tidak cukup. Cache dipisah berdasarkan sumber, revisi, lokasi, zona, metode dan periode. Validasi ulang saat pindah kota, hari, metode, status kalender atau versi. Jika tersedia data lama yang masih sah untuk konteks yang sama, tampilkan label tersimpan beserta sumber. Jika tidak ada, tampilkan waktu tidak tersedia, pilihan kota dan coba lagi. Hentikan pengingat yang bergantung pada data itu.
- **Kalender.** Simpan revisi dan status perkiraan. Koreksi otoritas menghitung ulang tampilan sesudah rekonsiliasi. Jangan menggeser tanggal catatan pengguna. Bila dua sumber berbeda, terangkan otoritas yang dipakai dan tahan publikasi wilayah jika belum dapat ditetapkan. Perhitungan astronomi tidak otomatis menetapkan awal Ramadan.
- **Konten.** Pertahankan naskah, nomor, bahasa, catatan kaki, atribusi dan edisi sebagai satu paket. Uji bagian baru sebelum aktivasi. Jangan mencampur edisi saat offline. Pisahkan indeks pencarian dari teks yang ditampilkan. Simpan hanya materi dengan izin. Pertahankan penanda pengguna saat menarik materi bermasalah.
- **Data privat.** Respons akun tidak masuk cache publik. Pisahkan penyimpanan tamu, akun dan musim. Data minimal satu catatan mencakup ID stabil, jenis, tanggal yang dimaksud, zona asal, musim bila relevan, nilai, versi dan status hapus. Jangan mengikat seluruh penanda Quran ke satu Ramadan.
- **Konflik.** Simpan perubahan dan entri antrean dalam transaksi lokal yang sama. Versi dasar yang sudah berubah menghasilkan konflik. Pertahankan kedua salinan jurnal untuk pilihan pengguna. Pengulangan ID operasi yang sama tidak menggandakan catatan. Jika penuh, beri peringatan dan jalur salin atau ekspor tanpa membuang data lama.
- **Kesalahan.** Masukan invalid perlu diperbaiki. Sesi habis memerlukan akun semula. Akses ditolak tidak diulang otomatis. Konflik memerlukan rekonsiliasi. Batas kuota mengikuti Retry-After bila tersedia. Timeout dan gangguan sementara memakai jeda bertambah dengan batas percobaan. Saat batas tercapai, tampilkan status gagal dan aksi ulang. Respons rusak tidak masuk cache.
- **Observabilitas.** Ukur nama operasi, status, latensi, umur cache, jumlah retry, versi dan galat terkelompok. Hindari isi jurnal, teks doa pribadi, token, alamat email, lokasi presisi dan aktivitas ibadah individu dalam log.

## 5. Jalur migrasi dan pemulihan

1. Inventaris akun, skema, kebijakan akses, storage browser, domain lama dan antrean. Pastikan login akun lama tidak menghasilkan pengguna baru. Perubahan origin membutuhkan jalur pengambilan data lokal sebelum host lama ditutup.
2. Bandingkan penggunaan basis sekarang dengan prototipe terisolasi kandidat. Gunakan dua akun sintetis, dua musim, tulisan Arab, tanggal ganda, perubahan offline dan penghapusan.
3. Latih impor yang bisa dijalankan ulang. Cocokkan jumlah, isi dan kepemilikan per akun. Target tanpa bukti periode tetap berada di arsip belum terklasifikasi. Siapkan pemulihan cadangan yang terbukti.
4. Bila migrasi disetujui terpisah, pertahankan satu sumber tulis per akun. Salin selisih terakhir, periksa ulang lalu buka bertahap. Jika ada selisih, hentikan perpindahan dan rekonsiliasi data baru sebelum mengembalikan jalur tulis.
5. Jika migrasi belum aman, pertahankan layanan lama yang teruji. Jika identitas atau riwayat belum aman, batasi versi baru untuk uji internal. Tidak ada penghapusan atau perubahan produksi dalam rencana ini.
