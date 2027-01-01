# MyRamadhan • Master plan kampanye Ramadan 2027

> Referensi historis. Untuk Teman Ramadhan, ikuti [panduan aktif](../FASE.md).

Draf keputusan produk dan teknis · 1 Januari 2027 · Indonesia

**Tujuan rilis** — Orang bisa membuka jadwal sesuai kota, mencatat ibadah, menulis refleksi meski koneksi terputus, lalu membawa pulang kenangan Ramadan. Ukuran keberhasilan terpenting adalah mereka bisa kembali besok dan menemukan catatannya.

**Keputusan pemilik** — Produk publik musiman dengan visi Ramadan Ecosystem. Hosting Cloudflare tanpa Vercel. Utamakan Next.js. Gunakan FigCraft lokal untuk eksplorasi setelah arahan berikutnya. Nama kerja mengikuti repo. Identitas visual, gaya, warna, tipografi, dan tata letak final masih terbuka.

**Usulan yang belum dikunci** — Akses dasar gratis, tamu dulu, akun opsional, Bahasa Indonesia dulu, sasaran kampanye 2027. Perkiraan internal repo 8 Februari hanya patokan kapasitas sekitar lima minggu. Konfirmasi awal dan akhir secara terpisah. H berarti hari pertama yang dipilih pengguna, E berarti hari pertama Idulfitri. Jadwal di bawah mengasumsikan pekerjaan produk, teknis dan editorial dapat berjalan paralel. Jika kapasitas terbatas, jalankan rencana minimum di bagian 9.

## 1. Siklus hidup kampanye

| Periode | Kebutuhan utama | Tindakan tim |
|---|---|---|
| Persiapan sampai H−8 | Kenal layanan, cek kota, coba jurnal, pilih target | Buka beta terbatas, tandai tanggal perkiraan, sediakan koreksi |
| H−7 sampai H−1 | Siapkan perangkat dan pengingat | Rilis bertahap, unduh jadwal, cek sumber dan tanggal setiap hari |
| H sampai hari terakhir | Akses cepat dan konsisten | Fokus pada stabilitas, konten terjadwal, bantuan menjelang sahur dan berbuka |
| Sepuluh malam terakhir | Refleksi, melanjutkan kegiatan, persiapan rekap | Hindari perubahan besar, periksa rekap untuk 29 dan 30 hari |
| E sampai E+14 | Baca ulang, ekspor, bagikan bagian pilihan | Matikan pengingat rutin, buka rekap, sediakan koreksi |
| Setelah E+14 | Akses data sendiri | Usulan mode arsip hemat biaya, tanpa kampanye aktif. Pertahankan akses, ekspor, sinkronisasi tertunda, pemulihan dan penghapusan akun |
| Musim berikutnya | Mulai lagi tanpa menimpa jurnal | Buat musim baru, tawarkan salin target secara eksplisit, pisahkan riwayat |

Jangan menutup akses atau menghapus data saat kampanye selesai. Sebelum menerima akun, tetapkan penanggung jawab dukungan, biaya di luar musim, kebijakan retensi dan pemberitahuan jika layanan berhenti.

## 2. Riset sebelum desain

1. Audit seluruh rute, menu, data lokal, fungsi Supabase, sumber API dan aset. Catat keputusan pertahankan, ubah, arsipkan atau pensiunkan per fitur. Bedakan fitur lama yang tetap bisa dibuka dari fitur yang siap ditulis di versi baru.
2. Wawancarai 6–8 calon pengguna dengan campuran pengguna lama, anak kos, keluarga, pekerja, orang yang sedang tidak berpuasa dan pemilik HP sederhana. Minta mereka menceritakan aktivitas kemarin, aplikasi yang dibuka saat sahur, kendala sinyal, kekhawatiran soal privasi dan cara memilih menu.
3. Bandingkan 3–5 produk Indonesia pada tugas yang sama. Catat waktu sampai jadwal ditemukan, kewajiban login, kualitas rujukan, akses ulang offline dan cara ekspor. Riset visual menunggu arahan terpisah.
4. Validasi satu contoh tiap perluasan dengan calon pemakai dan pengelola. Untuk resep ukur apakah daftar belanja dipakai. Untuk audio periksa izin, transkrip dan biaya. Untuk direktori cek siapa yang memverifikasi jam dan lokasi.
5. Hasil yang dibutuhkan berupa daftar masalah berurutan, bukti anonim, inventaris konten berizin, peta alur, keputusan cakupan dan estimasi biaya. Semua target di dokumen ini masih hipotesis sampai diuji.

## 3. Cakupan dan kriteria penerimaan

| Urutan | Paket | Syarat sebelum dibuka ke publik |
|---|---|---|
| P0 | Kota, zona waktu, kalender, jadwal salat, imsak dan berbuka | Kota manual tanpa GPS, sumber dan tanggal terlihat, transisi tengah malam benar di WIB/WITA/WIT, jadwal kemarin tak pernah dilabeli hari ini |
| P0 | Tracker puasa dan salat, target pribadi, refleksi | Catat dari Hari Ini, bisa ubah dan batalkan, hari kosong berbeda dari memilih tidak berpuasa. Alasan pribadi tidak wajib |
| P0 | Quran dasar | Buka surah, lanjut bacaan dan simpan penanda. Teks dan atribusi diperiksa, tersedia indikator bacaan yang tersimpan offline |
| P0 | Akun, data lama dan PWA | Pengguna tamu bisa mulai. Pengguna lama dapat mengambil riwayat. Versi terpasang dan browser melewati pengujian simpan, tutup, buka lagi, sinkron dan keluar akun |
| P0 | Bantuan dan kepercayaan | Sumber, privasi, ekspor, lapor masalah, hapus akun, status gangguan dan jalur pemulihan siap |
| P1 | Rekap pribadi dan berbagi | Ringkasan teks tersedia dari data sendiri. Kartu gambar opsional sesudah pratinjau dan pemilihan isi. Tidak memuat jurnal atau lokasi secara otomatis |
| P1 | Dapur Ramadan | Uji 7 resep untuk satu minggu, porsi, bahan, langkah, waktu, sumber dan daftar belanja yang dapat dicentang. Hindari klaim gizi tanpa peninjauan |
| P1 | Podcast | Pilot 3 episode pendek berizin dengan transkrip, kontrol putar, lanjut dengar dan pilihan hemat data. Tanpa putar otomatis |
| P2 | Ekosistem lokal | Uji direktori takjil, UMKM, acara masjid dan buka bersama di satu kota dengan tanggal kedaluwarsa, persetujuan publikasi dan kanal koreksi |
| Penelitian lanjutan | Komunitas, transaksi, video rekap, aplikasi native, layanan sepanjang tahun | Perlu bukti permintaan, penanggung jawab operasional, moderasi, biaya dan evaluasi risiko tersendiri |

**Fitur lama** — Petakan dzikir, doa, hadis, hafalan, sedekah, tarawih, kalender, statistik, bookmark, pengingat, pengaturan bahasa dan demo. Jangan menghilangkan riwayat karena layar penggantinya belum siap. Sediakan jalur baca aman atau pertahankan layanan lama sampai paritas data terbukti. Jika hanya mampu mengerjakan satu P1, pilih rekap pribadi. Jangan menampilkan menu kosong.

## 4. Navigasi, onboarding dan FigCraft

Hipotesis struktur informasi untuk diuji dengan pengguna, tanpa menentukan bentuk navigasi.

- **Hari Ini** untuk jadwal terdekat, catatan cepat dan melanjutkan aktivitas. Urutan mengikuti konteks kota dan waktu. Pengguna tetap dapat memilih kegiatan sendiri.
- **Ibadah** untuk Quran, tracker lengkap, target dan pustaka terverifikasi.
- **Jurnal** untuk menulis, melihat hari terdahulu, arsip, rekap dan ekspor.
- **Jelajahi** untuk konten yang benar-benar tersedia. Sembunyikan jika belum ada materi.
- **Saya** untuk akun, kota, periode Ramadan, perangkat, sinkronisasi, privasi dan bantuan.

**Alur perdana** — Buka tautan langsung ke tujuan. Untuk jadwal minta kota, tampilkan zona dan sumber, tawarkan koreksi tanggal. Jurnal dapat digunakan tanpa lokasi. Setelah simpan pertama, jelaskan risiko data lokal hilang bila penyimpanan dibersihkan. Tawarkan akun, instalasi dan notifikasi secara terpisah saat relevan. Tamu yang kembali tidak harus mengulang onboarding.

**Akun lama** — Sediakan pilihan masuk sejak awal. Ketika ada draf tamu, tunjukkan jumlah dan tujuan impor. Minta pengguna memilih gabung, biarkan lokal atau batal. Jangan otomatis memasukkan catatan tamu ke akun orang lain.

**Latihan FigCraft** — File Jurnal-Offline.figcraft memakai tiga frame dan tombol simulasi bagi pemilik akun. Catatan lokal, koneksi kembali dan konfirmasi server adalah status yang berbeda. Dalam implementasi nyata tampilkan juga proses sinkron, sesi habis, penyimpanan penuh, konflik dan gagal simpan. Kalimat privasi pada contoh harus ditinjau sesuai model akses sebelum publikasi.

**Tahap berikut setelah arahan desain** — Buat halaman alur, alternatif rancangan, komponen, keadaan gagal dan prototipe di file .figcraft lokal. Uji tugas dengan 5 orang per putaran, target 4 dari 5 berhasil tanpa bantuan untuk tiap tugas dan semuanya memahami apakah data sudah tersinkron. Ulangi jika gagal. Simpan file asli beserta ekspor pratinjau per revisi. Uji font Arab, pembesaran teks, keyboard, pembaca layar dan koneksi nyata di browser. Impor .fig bersifat best effort menurut CLI lokal.

## 5. Arsitektur awal Cloudflare

Pilih Next.js App Router static export di Pages selama halaman publik dapat dibangun lebih dulu. Data pribadi dan jadwal dinamis diambil dari Hono di Workers. Gunakan satu origin melalui aturan rute bila uji deployment membuktikan konfigurasi tersebut. Jika API memakai subdomain, uji cookie, CORS dan proteksi permintaan lintas situs secara eksplisit. Tidak ada kebutuhan hosting Vercel.

Production

```ts
Browser / installed PWA
  → Next.js static export on Cloudflare Pages
    → IndexedDB and service worker
    → Hono API on Cloudflare Workers
      → Session and ownership checks
        → D1 for seasonal records
      → Public schedule and content adapters
        → Reviewed upstream sources and dated cache
      → R2 for approved media when needed
```

Tests

```ts
Browser tests
  → Production static build
    → Isolated browser storage
    → Hono in local Workers runtime
      → Test sessions and local D1
      → Recorded public fixtures and simulated outages
```

**Batasan** — Static export tidak menyediakan SSR per permintaan atau Server Actions. Pakai rute tetap untuk jurnal privat. Terbitkan ulang halaman editorial saat konten berubah atau baca katalog publik dari API. Jika SSR menjadi syarat, uji jalur Workers terpisah terlebih dahulu. Cloudflare merekomendasikan vinext untuk jalur Workers. Perubahan runtime perlu pembuktian kompatibilitas dan keputusan baru.

**Uji teknis pertama** — Pada lingkungan terisolasi, buktikan deep link, refresh, OAuth callback, cookie, satu baca/tulis D1, cache privat, pembaruan service worker dan rollback. Pilih penyedia identitas sesudah memeriksa akun lama. Supabase Auth bisa menjadi jembatan sementara jika disetujui. Hono mengatur API, D1 menyimpan data, keduanya tidak menggantikan penyedia identitas.

## 6. API, data dan migrasi

| Kontrak awal | Perilaku yang diuji |
|---|---|
| GET /v1/seasons dan /v1/cities | Kode kota stabil, zona IANA, sumber, versi kalender dan status estimasi atau terkonfirmasi |
| GET /v1/schedules | Kunci kota, tanggal lokal, sumber dan versi. Ambil jadwal bulanan, validasi urutan waktu. Jika gagal, tampilkan salinan valid untuk kota dan tanggal yang sama atau pesan belum tersedia |
| GET /v1/quran dan /v1/content | Periksa struktur, nomor ayat, versi, hak distribusi dan atribusi. Materi belum ditinjau tetap berupa draf |
| GET /v1/me/changes dan POST /v1/me/sync | Sesi menentukan pemilik, perubahan bertahap memakai cursor, ID operasi unik, versi dasar, hasil per operasi dan penanda hapus |
| GET /v1/me/export dan DELETE /v1/me | Verifikasi ulang untuk tindakan sensitif, jelaskan dampak, ekspor dapat dibaca, penghapusan mencakup sesi dan data turunan sesuai kebijakan |

Audit eQuran.id dan sumber pembanding sebelum memilih. Periksa cakupan kota, waktu respons, kuota, izin penyimpanan offline, perbedaan metode dan mekanisme koreksi. Jangan mencampur dua sumber jadwal diam-diam. Sediakan perubahan tanggal oleh pengelola dengan riwayat, opsi pribadi dan pratinjau dampak. Pertahankan tanggal asli catatan.

**Model awal** — Identitas internal dan pemetaan akun lama, profil, musim, pilihan periode per pengguna, target per musim, log harian per tanggal lokal dan jenis, jurnal berversi, penanda Quran, operasi sinkronisasi, katalog konten, bukti izin dan riwayat revisi. Pisahkan kemajuan bacaan lintas tahun dari target musiman. Gunakan ID akun dari sesi pada setiap kueri privat. Uji dua pengguna yang saling menebak ID. Jangan menyamakan aturan akses Supabase dengan perilaku D1.

**Migrasi bertahap**

1. Inventaris tabel, fungsi, kebijakan akses, akun, zona waktu, antrean offline dan pengguna yang belum pernah tersinkron. Catat cakupan aktual produksi secara terpisah dari skema repo.
2. Uji dengan data sintetis. Petakan ID lama secara deterministik. Target tanpa periode yang dapat dibuktikan masuk arsip belum terklasifikasi. Jangan otomatis memindahkannya ke tahun baru.
3. Lakukan simulasi berulang pada salinan terotorisasi. Bandingkan jumlah per pengguna dan jenis, isi teks Arab, tanggal, duplikasi, kepemilikan dan kemampuan memulihkan cadangan.
4. Tetapkan satu sumber tulis per akun. Saat pindah, tahan perubahan sebentar, salin selisih terakhir, cocokkan ulang dan buka terbatas. Klien lama perlu jalur untuk mengirim antrean yang tertinggal. Bila domain berubah, sediakan ekspor atau transfer dari origin lama sebelum ditutup.
5. Jika ada selisih, hentikan perluasan. Pertahankan catatan baru dalam antrean aman, rekonsiliasi sebelum mengembalikan sumber tulis. Jangan sekadar mengganti DNS. Pemindahan produksi memerlukan keputusan terpisah.

## 7. Offline, instalasi dan perlindungan pengguna

- Simpan data lokal dan operasi kirim dalam satu transaksi IndexedDB. Tampilkan status lokal sesudah transaksi berhasil. Jangan menampilkan sukses jika penyimpanan penuh. Pertahankan teks untuk disalin atau dicoba lagi.
- Pisahkan tamu, akun dan musim. Kirim ulang saat aplikasi aktif, dibuka kembali, koneksi pulih atau pengguna mencoba manual. Jangan bergantung pada sinkronisasi latar belakang. Ulangi kegagalan sementara dengan jeda terbatas. Saat sesi berakhir, minta masuk ulang ke akun yang sama.
- Pengiriman ulang harus aman dari duplikasi. Jika dua perangkat mengedit jurnal yang sama, simpan dua versi dan tawarkan perbandingan. Penghapusan yang belum tersinkron tidak boleh menghidupkan kembali catatan lama.
- Cache hanya aset publik berversi, jadwal dan bacaan yang dipilih. Respons akun tidak masuk cache bersama. Saat keluar, lindungi antrean tertunda, jelaskan konsekuensi dan pisahkan data perangkat dari akun berikutnya.
- PWA membutuhkan manifest, ikon, HTTPS, cakupan service worker, halaman offline, versi skema dan prosedur pembaruan aman. Uji instalasi Android dan petunjuk manual iOS, peluncuran tanpa jaringan setelah kunjungan awal, serta penggunaan penuh tanpa instalasi.
- Minimalisasi data. Jangan merekam isi jurnal, alasan tidak berpuasa, lokasi presisi atau detail ibadah dalam analitik. Jelaskan siapa yang secara teknis dapat membaca jurnal. Jangan menjanjikan enkripsi ujung ke ujung sebelum tersedia. Periksa izin akses, retensi, ekspor dan penanganan laporan sebelum beta.

## 8. Operasi, kualitas dan ukuran keberhasilan

**Konten** — Penulis mencantumkan sumber, hak pakai dan tanggal berlaku. Peninjau memeriksa rujukan agama dan teks Arab. Editor menerbitkan dengan jadwal, versi dan tombol tarik. Untuk pilot, gunakan berkas konten terkendali versi. Pertimbangkan CMS setelah frekuensi publikasi dan jumlah editor jelas.

**Anggaran dan beban** — Simulasikan 1.000, 10.000 dan 50.000 pengguna harian sebagai skenario, tanpa menganggapnya prediksi. Hitung permintaan per pengguna, baris dibaca/ditulis, penyimpanan, audio, pemantauan dan identitas. Uji lonjakan serempak sebelum Maghrib di tiga zona. D1 memproses kueri per basis data secara berurutan. Ukur antrean, gunakan indeks dan cache publik, gabungkan operasi pendek dan hindari pemuatan seluruh riwayat. Bila batas tercapai, kurangi audio dan statistik dahulu, pertahankan pencatatan lokal. Tentukan plafon biaya sebelum beta.

| Pemeriksaan | Ambang usulan untuk rilis |
|---|---|
| Unit dan integrasi | Musim 29/30 hari, ganti kota, lewat tengah malam, koreksi tanggal, penyedia mati, duplikasi operasi dan konflik lulus |
| E2E | Tamu ke akun, pengguna lama, paksa tutup offline, dua perangkat, sesi kedaluwarsa, logout lalu akun berbeda, ekspor dan pembaruan PWA lulus |
| Perangkat | Android kelas bawah, iPhone Safari dan mode terpasang, Chrome/Firefox/Edge desktop. Uji 320 px, tablet, rotasi, teks 200%, keyboard, pembaca layar dan Arab |
| Keandalan | Nol kehilangan data atau akses silang dalam pengujian, pemulihan cadangan terbukti, tanpa bug kritis terbuka. API internal p95 di bawah 800 ms dan galat di bawah 1% pada beban rencana |
| Kinerja | Target p75 LCP ≤2,5 detik, INP ≤200 ms, CLS ≤0,1. Pisahkan hasil laboratorium dan data lapangan |
| Produk | Ukur keberhasilan tugas awal, waktu menemukan jadwal, penggunaan ulang hari ke-7, keberhasilan sinkron dan ekspor. Gunakan agregat tanpa isi pribadi. Tetapkan baseline dari beta |

## 9. Kalender kerja dan keputusan rilis

| Waktu usulan | Pemilik fungsi | Hasil yang harus ada |
|---|---|---|
| 1–4 Jan | Produk dan teknis | Audit lama, wawancara awal, sumber dan izin, estimasi kapasitas, keputusan akun serta biaya |
| 5–10 Jan | Produk, desain dan platform | Uji struktur tugas, coba deploy staging setelah otorisasi, buktikan autentikasi dan D1. Eksplorasi desain hanya setelah arahan |
| 11–17 Jan | Frontend dan backend | Alur kota sampai jadwal, tracker dan jurnal sampai sinkron, migrasi percobaan dan kerangka PWA |
| 18–24 Jan | Tim aplikasi, konten dan QA | Quran, pemulihan data, ekspor, pengujian fisik, simulasi beban dan uji pengguna |
| 25–31 Jan | QA dan operasi | Beta terbatas, latihan rollback, perbaikan kritis, bekukan fitur baru, putuskan rilis |
| 1 Feb sampai H | Pengelola kampanye | Buka bertahap jika lolos, pantau jadwal dan dukungan. Geser lebih awal jika kalender berubah |
| H sampai E+14 | Operasi dan editorial | Pantau insiden harian, aktifkan konten yang lolos, uji lalu buka rekap, evaluasi dan arsip |

**Jika waktunya sempit** — Tunda podcast, resep, rekap visual dan fitur sosial terlebih dahulu. Jika migrasi atau autentikasi gagal, jangan pindahkan akun. Pertahankan jalur lama yang telah diuji dan batasi rilis baru ke jadwal publik serta konten terverifikasi. Jika jadwal belum dapat dipercaya, jangan menerbitkan countdown. Jika arahan desain belum ada, lanjutkan audit, kontrak dan pengujian teknis tanpa membekukan UI.

**Operasi harian** — Tetapkan petugas untuk koreksi jadwal, laporan privasi, gangguan autentikasi, antrean gagal dan kesalahan konten. Saat insiden, hentikan fungsi terdampak, tampilkan status, lindungi tulisan lokal, pulihkan versi yang terbukti, cek ulang dan catat penyebab. Setelah kampanye, ukur manfaat per fitur dan pilih satu eksperimen ekosistem berikutnya.

## 10. Dasar rencana dan batas verifikasi

Repo awal 3e04064 pada branch fix/vite-security-dec15. Lihat src/lib/ramadan-dates.ts, src/hooks/useRamadanGoals.ts, src/lib/offline-sync.ts, src/pages/LandingPage.tsx, docs/release-checklist.md serta migrasi Supabase. Kondisi database produksi belum diperiksa.

- [Cloudflare Pages untuk Next.js statis](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/) dan [batas static export Next.js](https://nextjs.org/docs/app/guides/static-exports)
- [Opsi Next.js di Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) dan [Hono di Workers](https://hono.dev/docs/getting-started/cloudflare-workers)
- [Batas D1](https://developers.cloudflare.com/d1/platform/limits/) dan [API D1](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [Panduan PWA Next.js](https://nextjs.org/docs/app/guides/progressive-web-apps)

Dokumen ini merupakan rencana. Belum ada implementasi baru, migrasi, deployment, hasil riset pengguna atau jaminan kapasitas. Contoh FigCraft menguji alur dan koneksi alat. Pengujian sinkronisasi nyata dilakukan setelah implementasi.
