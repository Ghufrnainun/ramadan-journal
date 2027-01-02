# Checkpoint engineering

Branch feat/teman-ramadhan-engineering dari origin/feat/teman-ramadhan-planning 4161a23907d4a658f6b8606252adc4833a843c49. Worktree D:/VsCode/ramadan-engineering terpisah. Di workspace awal ada perubahan bun.lockb, package*.json, dokumen API, keputusan K10–13, indeks, validasi, OpenSpec, desain dan state lokal. Dibaca sebagai acuan, tidak disertakan. Fase 01 dan K09 tetap berlaku. Tanpa aktivasi wilayah, materi bersyarat, produksi atau migrasi pengguna.

Status terkini ada di [lanjutan verifikasi](#lanjutan-dari-68c91e2) dan [laporan](FINAL-REPORT.md). Tabel awal dan serah terima pertama dipertahankan sebagai riwayat.

## Pembagian awal

| ID | K / I / V | Perilaku | Pemilik dan file | Status | Bukti dan langkah |
|---|---|---|---|---|---|
| Waktu | K11–12 I1 V01–02 | Tolak hari atau kota salah, bedakan estimasi | A src/lib/time/ dan tes | IN_PROGRESS | Uji sebelum pemasangan |
| Simpan | K03 I2–3 V03–04 V10 | Persistensi, operasi ke-501, pemilik, restore | B src/lib/private/, offline-sync.ts dan tes, useAuth.tsx, supabase/migrations/20270101000100_private_records.sql, scripts/private/ | IN_PROGRESS | Regresi pemangkasan, PostgreSQL lokal |
| Catat | K06 I4 V05 | Puasa dan jurnal per tanggal, target | Utama src/lib/journey/ dan tes | READY | Uji lewat perubahan tanggal |
| Baca | K10 K13 I5 V06 | Posisi terpisah dari teks | A src/lib/reader/ dan tes | READY | Sesudah waktu |
| Rekap | K05 I6 V08 | Filter pemilik dan musim | Utama src/lib/journey/ | READY | Dua panjang musim |
| Integrasi | I7 V07 V09 | Komposisi aplikasi, PWA, akun dan bahasa | Utama src/App.tsx, src/main.tsx, src/pages/, src/components/, src/hooks/, src/i18n/, vite.config.ts, public/sw.js, scripts/, package*.json, docs/engineering/ | READY | Periksa browser offline dan lonjakan lokal |
| Penerimaan | I1–7 V01–10 | J1–7 | C src/test/acceptance/ | IN_PROGRESS | Uji mandiri lalu audit konteks baru |

Kontrak awal memakai pemilik terikat sesi, ID rekaman stabil, nilai JSON, tanggal lokal YYYY-MM-DD dan zona IANA asli. Satu jalur tulis lokal dengan antrean per pemilik. Hindari mengganti stack saat keputusan platform terbuka. Saat layanan gagal, catatan tetap dapat dibuka dan diekspor. Uji pembatalan dengan data sintetis dan basis baru, pertahankan sumber lama.

Baseline npm ci terisolasi, OpenSpec strict revisi kerja valid. Lanjutkan pemeriksaan bagian 8, uji gagal lalu lulus, tinjau integrasi, verifikasi snapshot sebelum push. Docker tidak aktif. Konfigurasi publik lama mengarah keluar, cegah setiap koneksi pengujian ke layanan itu.

## Putaran implementasi

- Baseline 4161a23 bersih dengan npm ci tanpa hook instalasi. Dua typecheck dan build lulus, JS 1.492.368 byte. validate:env dan check:rls statis lulus via npm run ci, lint berhenti dengan 24 error. Test penuh 10 lulus, dua suite gagal memuat config. Browser Chromium terisolasi 5/5 dialihkan dari dashboard ke login. Tanpa koneksi ke backend luar.
- 0dc4017 alat uji lokal, 3716dcb koreksi lint pemanggil lama. PostgreSQL 19 PGlite dan IndexedDB sintetis terbuka, Chromium dan WebKit berjalan. Model utama tetap. A dan B Sol high, C Luna max diminta, ketiganya dilanjutkan setelah interupsi. Kepemilikan B diperluas ke migrasi 20260207032955 untuk kegagalan 42P07 pada database kosong.
- I1 TESTED domain A. I2 TESTED tamu lewat IndexedDB simulasi. I3 IN_PROGRESS, pemangkasan 550 menjadi 500 direproduksi. I4/I6 TESTED domain dan penerimaan awal. I7 IN_PROGRESS, worker menolak no-store pada harness lokal, login dan telemetri diuji terarah. I5 IN_PROGRESS. Lanjutkan integrasi route aplikasi, J1–7 browser/database dan audit.

## Serah terima pertama pada 46e5562

Revisi kode `1fc75776898f23c4aa85758360e4c598bf232ecb` pada `feat/teman-ramadhan-engineering`. Seluruh agen telah menyerahkan hasil. C uji independen menulis acceptance, C audit independen memeriksa tanpa menulis. Utama mengambil alih setelah serah terima dan memeriksa integrasi. Bukti di [laporan](FINAL-REPORT.md) dan [panduan pemanggil](UI-INTEGRATION.md) menggantikan status awal di atas.

| ID | K / I / V | Perilaku | Pemilik dan jalur | Status | Hasil dan batas |
|---|---|---|---|---|---|
| J2 | K11–12 I1 V01–02 | Kota, hari, waktu dan kalender | A dan utama · src/lib/time, VerifiedSchedule | TESTED | Jadwal dan DST, pembatalan terpisah, 64 menjadi 1, konfirmasi tidak ditimpa. Aktivasi wilayah NEEDS_DECISION. |
| J1 | K03 I2 V03 | Tamu tanpa izin lokasi | B dan utama · src/lib/private, src/pages/JourneyPage.tsx | VERIFIED | Chromium offline dan WebKit online. Enam entri, ekspor saat jurnal rusak, kegagalan kuota dan retry. |
| J3–4 | K03 I3 V04 | Akun dan sinkronisasi | B dan utama · src/hooks/useAuth.tsx, src/lib/private, scripts/private, supabase/migrations | TESTED | SQL aktual, 501 target, ACK hilang, konflik dan tombstone, antrean kosong. Google nyata BLOCKED. |
| J1/J6 | K06 I4 V05 | Catatan dan target | Utama · src/lib/journey, src/components/journey | VERIFIED | Simpan, koreksi, benturan dua tab, urungkan, jeda dan lanjut. |
| J5 | K10 K13 I5 V06 dan V06-K10 | Posisi, edisi dan atribusi | A dan utama · src/lib/reader, VerifiedReader, Reading | TESTED | Empat versi metadata cocok. Materi lengkap dan distribusi NEEDS_DECISION. |
| J6 | K05 I6 V08 | Arsip dan rekap | Utama dan C · src/lib/journey, src/test/acceptance | VERIFIED | Dua musim sintetis 29/30 hari. Total pribadi, revisi dan pengecualian target lama. |
| J1/J7 | K08 I7 V07 V09 | PWA dan ketahanan | Utama · public/sw.js, scripts/browser.mjs, supabase/functions | TESTED | Worker dan browser lokal lulus. Perangkat fisik BLOCKED. Tampilan final WAITING_DESIGN. |
| J7 | I3 I7 V10 | Pemulihan | B dan utama · scripts/private/verify.mjs | VERIFIED | Backup lokal, replay sintetis 503 mutasi, 502 baris cocok. Retensi dan PITR produksi OUT_OF_SCOPE. |

`npm run ci` lokal 111/111 dalam 22 file, 0 advisori npm, tsc aplikasi dan tooling, Deno 2/2, worker, PostgreSQL, dua klien, browser dan OpenSpec strict lulus. Detail pengukuran, batas dan perintah ada di laporan. Pemeriksaan ulang dari sesi baru dimulai dengan `git status -sb`, `git rev-parse HEAD`, `git ls-remote origin refs/heads/feat/teman-ramadhan-engineering` dan perbandingan basis. Jangan ulang push yang sudah cocok. Lihat hasil Git terakhir pada laporan penutup sesi. Untuk melanjutkan cakupan eksternal diperlukan bukti wilayah, keputusan konten, perangkat dan otorisasi akun/lingkungan yang sesuai. Fase desain dan K09 tetap tertahan.

## Lanjutan dari 46e5562

Basis lokal dan remote sebelumnya sama persis pada 46e556237fd055e4c59560b01e7c166b2fef1b51. Worktree engineering bersih saat masuk, tanpa perubahan basis atau penyalinan file dari worktree perencanaan. A, B, C dan reviewer independen kembali lewat sesi native yang sama. Model utama tetap.

| ID | Perilaku dan pemilik | Bukti lokal pada diff lanjutan |
|---|---|---|
| I1, I5 | A dan utama · waktu, pembaca, komponen pemanggil | TESTED · 3423ed6, 7986f3b, bd0a7f9. Sepuluh kegagalan domain dan lima kegagalan komponen sebelumnya. Cek umur cache, ordinal, pembatalan, edisi berubah dan layanan pengganti. Layanan bersyarat tetap tidak aktif. |
| I2, I3 | B dan utama · penyimpanan, sesi, konflik | TESTED · 469098d, 58bbdae, e6a999c. 101 tes lintas domain, penyimpanan, SDK dan penerimaan lulus. Dua klien 501 target, 64 replay, antrean akhir kosong. Reviewer mengulang 96 tes. Galat logout 503 dan sesi ditolak 401 teruji lewat browser lokal. |
| I4, I7 | C dan utama · jurnal serta worker | TESTED · 9c5359b, cb0ff1c. Repro tanggal berganti pada 00.01 Jayapura dan respons HTML 200 untuk skrip. Sesudah perbaikan ekspor tetap mencatat hari semula, worker menolak pembaruan rusak. Browser Chromium dan WebKit lokal lulus. |
| I4 · J1 | C dan utama · jurnal dan urungkan | VERIFIED · bb21de8, 6bac5fe. Dua kegagalan lama ditutup. Delapan tes koreksi lulus, termasuk hapus lokal dan versi berbeda dengan isi sama. Dua tab Chromium mempertahankan draf baru dan jurnal lama saat tab usang mencoba menyimpan. |
| I5, I6 · J5–6 | Utama · edisi Arab, penanda dan arsip | TESTED · b1dd8e8, b213a14. Pemeriksaan edisi penuh di memori lulus untuk 114 surah, 6.236 ayat dan 30 juz. Kredit penanda terjemahan dan revisi terakhir musim teruji. Aktivasi NEEDS_DECISION. |
| I1, I5, I7 · J2, J5 | A dan utama · jadwal, musim, transport dan pembaca | TESTED · c0c8949, cc698a1. Satu permintaan untuk 64 pembaca dengan label berbeda. Empat kegagalan terkait kedaluwarsa dan transport macet ditutup. 88 tes terarah lulus. |
| I2, I4 · J1 | Utama · pembacaan sesi | VERIFIED · 2948622. Satu transaksi menggantikan tujuh per pemuatan. Asal baru setelah penghapusan menolak suntingan dari ruang lama. |
| I3, I7 · J3–4, J7 | B dan utama · migrasi checklist, RPC, pengaturan dan uji akses | VERIFIED lokal · 3914ba4, d6180c3. RLS PostgreSQL untuk 18 tabel. Reviewer mengulang 14 tes dan reproduksi lintas pemilik. Penghapusan tertahan dengan 23503 sampai relasi lama diperbaiki. Ekspor tetap tersedia. |
| I2, I7 · J1, J7 | Utama · scripts/browser.mjs | VERIFIED lokal · 2b5c8de, f038f1a. Chromium menolak pembaruan rusak, menerima versi sehat dan memulihkan draf saat proses baru dimulai offline. Chromium dan WebKit membuka ulang tab offline dan mengekspor enam entri. Instalasi di perangkat fisik BLOCKED. |

Revisi kode `f038f1a2ec1d6b2d3c59239314f031f1c15cb690`. Integrasi lokal lulus 162 tes di 26 file, lint, validasi konfigurasi, pemeriksaan akses PostgreSQL dan build. Pengujian browser memakai server loopback, profil sementara dan akun sintetis. A dan C sudah menyerahkan hasil. Sesi B terhenti setelah mengirim hasil pengujian. Utama mengambil alih, memeriksa diff dan menguji ulang. Tidak ada penulis aktif.

Untuk melanjutkan, cocokkan HEAD, status dan SHA remote seperti pada serah terima pertama. Lihat [laporan](FINAL-REPORT.md) untuk perintah verifikasi, bukti dan langkah pemulihan serta [panduan UI](UI-INTEGRATION.md) untuk kontrak pemanggil. SHA dokumentasi, hasil pemeriksaan akhir, push dan CI dicatat di balasan penutup agar tidak membuat siklus commit. Cakupan tersisa menunggu bukti wilayah dan izin edisi, akses OAuth dan backup yang sah, perangkat fisik serta desain. Tidak ada aktivasi otomatis.

## Lanjutan dari 68c91e2

Branch kerja sama dengan origin pada `68c91e279e066346fd6c40edf6b4d15285df12d1` saat masuk. Revisi kode terbaru `d3648ed47fe945c1fdebeb45c502cc8a9d7cdcd2`. Bukti sebelumnya tetap berlaku sebagai riwayat. A, B, C dan auditor independen bekerja di sesi native terpisah. Model utama tetap. Tidak ada penulis yang masih aktif.

| ID | Pemilik dan jalur | Status dan bukti |
|---|---|---|
| I1 V01 J2 | A dan utama · src/lib/time | VERIFIED lokal · d0c86f0. Cache jadwal mematuhi batas sumber, umur respons dan keharusan validasi ulang. Cegah penggunaan kembali salinan lama ketika respons terbaru sudah melewati batas. |
| I5 V06 V06-K10 J5 | A · src/lib/reader | VERIFIED lokal · 5834766. Pembacaan paket uji yang macet mengembalikan timeout atau pembatalan. Distribusi edisi tetap NEEDS_DECISION. |
| I2 I3 V03 V04 V10 J3–4 J7 | B dan utama · src/lib/private | VERIFIED lokal · 58f455c, 5953d6d. Setelah penghapusan di tab lain, respons sinkronisasi lama tidak mengisi ulang cache, ekspor dan arsip tertunda ditolak. Ekspor tidak memerlukan tulis lokal. Impor identik tidak membuat konflik. |
| I4 V05 J1 J6 | Utama · Records.tsx, JourneyPage.tsx, src/lib/journey, scripts/browser.mjs | VERIFIED lokal · f5c23b4, d3648ed. Urungkan alasan, reset, dua tab mengedit target dan jeda di tab sendiri lulus di Chromium. Perubahan lama ditolak tanpa membuang teks yang sedang diketik. |
| I6 V08 J6 | C dan utama · src/test/acceptance/recap-recovery.test.ts, src/lib/journey | VERIFIED lokal · 20cef93. Tiga kegagalan direproduksi. Empat kasus lulus termasuk penolakan rekap jika entri di musim terpilih rusak. |
| I7 V07 V09 V10 J1–7 | Utama dan auditor · scripts/browser.mjs, tes integrasi dan bukti | TESTED · 182/182 tes di 27 file, lint, typecheck aplikasi, PostgreSQL 18 tabel, build, Chromium dan WebKit lulus. Auditor mengulang 32 tes penyimpanan dan rekap. |

Lihat [laporan](FINAL-REPORT.md) dan [panduan integrasi](UI-INTEGRATION.md). Periksa status, HEAD dan SHA remote sebelum melanjutkan. Verifikasi snapshot akhir, hasil push dan status CI dilaporkan di balasan penutup. Google nyata dan perangkat fisik tetap BLOCKED, wilayah dan hak edisi NEEDS_DECISION, tampilan akhir WAITING_DESIGN. Operasi produksi tetap OUT_OF_SCOPE.
