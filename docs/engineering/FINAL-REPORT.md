# Laporan engineering Teman Ramadhan

**Parsial untuk rilis.** Alur engineering lokal terintegrasi pada `1fc75776898f23c4aa85758360e4c598bf232ecb`. Build biasa dapat mencatat tanpa akun, memulihkan posisi baca dan mengekspor data. Wilayah, keputusan kalender dan naskah publik tetap ditahan. Pelaksanaan paralel ini tidak mengubah fase 01, K09 atau persetujuan lain.

[Checkpoint](PROGRESS.md) · [Kontrak UI dan graf pemanggil](UI-INTEGRATION.md) · [Matriks penerimaan](../VALIDASI.md) · [OpenSpec](../openspec/changes/ramadan-core/tasks.md) · [Mandat](LONG-RUN.md)

## Perubahan dan batas

Basis `origin/feat/teman-ramadhan-planning` pada `4161a23`, branch `feat/teman-ramadhan-engineering` di worktree terpisah. Acuan tambahan K10–K13 dan API-GLOBAL dibaca dari revisi kerja perencanaan. File tersebut milik kontributor lain dan belum semuanya tersedia di basis. Tidak ada perubahan desain, migrasi data pengguna, operasi produksi, PR, merge atau deploy.

- Jalur tulis memakai React, Vite, TypeScript, SDK Supabase dan IndexedDB. Tamu bisa langsung masuk ke `/dashboard`. Alur lama yang mengharuskan profil, mengarang waktu cadangan, atau membuka materi bersyarat tidak dipasang di router. Sumber halaman lama tetap ada. `/demo` dan `/onboarding` mengarah ke dasbor. Rute uji API, dzikir, hadis, doa dan hafalan lama tidak aktif. Lihat arsip lewat `/settings`. Permukaan inti memakai komponen fungsional sementara. Tata letak akhir belum diputuskan.
- Memperbaiki pemanggil lama yang gagal lint, pemuatan tanpa environment, pemangkasan antrean, pemeriksaan sesi dan versi, konflik, telemetry, cache dan jalur pemulihan. Tidak ada framework domain tambahan. Aksi sekali jalan mengembalikan Promise. Perubahan lokal dikirim melalui subscription yang dilepas pada unmount. Koneksi database dan server uji ditutup saat selesai.
- Alternatif Next.js, Hono dan D1 tetap kandidat. Penggantian saat ini akan memerlukan penggantian aturan akses, kontrak sesi, efek offline dan migrasi kedua tanpa keputusan platform. Bukti dua akun memakai stack saat ini. Perbandingan implementasi lintas stack belum dilakukan. Target hosting Cloudflare belum diuji dari edge.

## Hasil penerimaan

| Irisan dan syarat | Bukti yang dapat diulang | Batas |
|---|---|---|
| I1 V01 K11–12 J2 | [Waktu](../../src/lib/time) dan [pergantian kota](../../src/test/acceptance/schedule-journey.test.ts) menguji WIB, WITA, WIT, tanggal, zona, urutan, jam berimpit, London +00/+01 pada 28–29 Maret 2026, setelah Isya, sumber, cache, pembatalan dan revisi. [Render](../../src/test/acceptance/rendered.test.tsx) menampilkan jadwal tersimpan dan menghapus hitungan saat pindah ke kota tertahan. | Katalog lokal 24 baris dari GeoNames per 1 Januari 2027, termasuk kota kecil dan nama ambigu. Cakupan parsial. Tidak ada pemilihan GPS atau profil publik aktif. Tidak ada pengingat sistem. |
| I1 V02 J6 | [Musim](../../src/lib/time/season.test.ts) memisahkan otoritas, estimasi, revisi, tarawih pertama, malam ke-21, akhir 29/30, Idulfitri, arsip dan tahun berikut. Jadwal kedaluwarsa dan periode tanpa akhir tidak boleh menutupi musim selanjutnya. | Batas waktu dan otoritas sintetis. Tidak ada tanggal resmi yang disimpulkan. |
| I2 V03 J1 | [Browser](../../scripts/browser.mjs) membuka tamu tanpa hak GPS dan tanpa login, memilih Jayapura di perangkat berzona Los Angeles, menulis saat offline di Chromium, menutup tab, membuka lagi dan memeriksa enam entri ekspor. Injeksi kuota penuh mempertahankan tulisan, lalu percobaan ulang berhasil. WebKit membuktikan ekspor setelah satu isi jurnal rusak. | IndexedDB nyata dalam profil sementara. WebKit diuji buka ulang online. Skema tak dikenal ditolak tanpa ditimpa. Penghapusan seluruh data browser tidak dapat dipulihkan tanpa salinan. |
| I3 V04 J3 | Browser menjalankan callback SDK sintetis, penolakan impor, persetujuan, pengulangan 0 tambahan, keluar A, B kosong, kembali ke A, ekspor dan penghapusan A. [Auth](../../src/lib/private/auth.test.tsx) dan [uji sesi](../../src/hooks/useAuth.test.tsx) menolak handle lama dan pemilik cache yang tidak cocok. | Auth dan transport PostgREST disimulasikan di loopback. Login Google, sesi Supabase asli dan kebijakan cadangan penyedia belum diverifikasi. |
| I3 V04 J4 | [Dua klien](../../scripts/private/two-clients.mjs) menjalankan dua sesi pemilik sama, 501 target unik plus jurnal, restart, putus setelah commit, retry 64 ID yang sama, dua versi konflik, resolusi dan penghapusan lintas klien. Hasil 506 receipt unik, satu konflik, 502 baris termasuk jurnal terhapus versi 4, kedua antrean 0. [Tes store](../../src/lib/private/store.test.ts) menguji respons parsial, terbalik, isi salah, perubahan ketiga dan jeda retry. | Dua profil menggunakan fake-indexeddb dan SQL aktual PGlite. Dua tab Chromium juga menguji benturan edit. Belum dua perangkat fisik. |
| I4 V05 J1/J6 | [Catatan](../../src/lib/journey/records.test.ts) dan [rekap](../../src/lib/journey/recap.test.ts) menguji empat keadaan puasa, koreksi kemarin, hapus, urungkan, draf, mood, alasan, aktivitas, pembatasan versi dan perubahan zona. Browser menambah, menjeda, melanjutkan dan menghapus target. | Status selesai perlu tindakan pengguna. Simpan draf eksplisit. Teks yang belum disimpan bisa hilang saat meninggalkan halaman. |
| I5 V06 dan V06-K10 J5 | [Reader](../../src/lib/reader/reader.test.ts) dan [penerimaan](../../src/test/acceptance/reader-journey.test.ts) menguji 114 surah, 6.236 posisi, juz, 2:142/global 149, atribusi, versi, footnote, tanpa penggantian edisi, 403/429, timeout, no-store dan paket offline sintetis. Browser memulihkan posisi dan penanda sesudah ganti bahasa tanpa mencentang tadarus. | Indeks tersedia offline. Teks Arab dan terjemahan belum diaktifkan. Materi opsional, audio dan distribusi naskah offline menunggu pemeriksaan hak dan isi. |
| I6 V08 J6 | [Dua musim](../../src/test/acceptance/seasons-archive.test.ts) membuktikan akhir estimasi direvisi, awal bergeser tanpa memindahkan catatan dan tanggal kosong tetap kosong. Total manual musim 29 hari ialah 1 selesai, 1 berjalan, 1 tidak puasa, 2 salat, 1 tarawih, 2 tadarus, 1 sedekah, 1 jurnal dan 1 target. Musim 30 hari memuat 1 selesai, 1 salat dan 1 target. Target tanpa musim terpisah. | Angka sintetis per akun. Teks, alasan, mood dan lokasi tidak masuk rekap. Ekspor privat tetap lengkap. Tanpa Tenun, kartu publik atau publikasi. |
| I7 V07 J1/J5/J7 | Chromium 161.0.8219.4 lebar 360 dan WebKit 27.2 lebar 820, tinggi 800. Tab mengakses kontrol, Enter membuka Catat. Teks 200% di dasbor tidak melebarkan dokumen. Preferensi minim gerak disetel. Render ID/EN memeriksa RTL, kredit dan encoding literal. PWA Chromium melewati perubahan versi saat antrean masih ada dan respons sengaja hilang. | Mode browser biasa. Belum instalasi mandiri, iOS Safari, Android kelas bawah, pembaca layar, semua ukuran dan efek, atau QA visual final. |
| I7 V09 | Lihat metrik lokal serta model biaya di bawah. Gangguan lambat, offline dan hang diinjeksikan hanya secara lokal. | Belum ada bukti batas akun aktual, biaya produksi atau kapasitas vendor. |
| I3/I7 V10 J7 | [Migrasi dan restore](../../scripts/private/verify.mjs) menguji instalasi kosong, upgrade, rollback saat kegagalan, ulang migrasi, A/B/anon, backup fisik, restore dan replay. IndexedDB sintetis membatalkan upgrade v2 lalu membuka v1 beserta data dan metadata yang sama. | Uji pemulihan setelah backup bergantung pada log sintetis terpisah. PITR dan retensi produksi belum tersedia sebagai bukti. |

## Pemeriksaan penerbit

Baca terbatas 2 Januari 2027 WIB dari mesin pengujian, terpisah dari CI. Adapter menerima enam peristiwa dari [eQuran Semarang 19 Februari 2026](https://equran.id/api/v2/shalat?provinsi=Jawa+Tengah&kabkota=Kota+Semarang&bulan=2&tahun=2026) dan [AlAdhan London 29 Maret 2026](https://api.aladhan.com/v1/timings/29-03-2026?latitude=51.50853&longitude=-0.12574&method=3&iso8601=true&timezonestring=Europe%2FLondon), HTTP 200. Metode 3 hanya untuk pemeriksaan kontrak. Kecocokan format belum membuktikan akurasi wilayah. Data katalog terbatas mengikuti [GeoNames](https://www.geonames.org/export/) dan [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[Katalog ID](https://quranenc.com/api/v1/translations/list/id) dan [EN](https://quranenc.com/api/v1/translations/list/en) masing-masing mengembalikan tiga entri. Versi sama dengan metadata pembaruan untuk [indonesian_affairs 1.0.1](https://quranenc.com/api/v1/translations/updates?key=indonesian_affairs), [indonesian_sabiq 1.1.3](https://quranenc.com/api/v1/translations/updates?key=indonesian_sabiq), [english_rwwad 1.0.22](https://quranenc.com/api/v1/translations/updates?key=english_rwwad) dan [english_saheeh 1.1.2](https://quranenc.com/api/v1/translations/updates?key=english_saheeh). Probe terisolasi `loadPassage` memakai indonesian_affairs 2:142. Respons 200, privat dan `no-store`, terjemahan valid di memori dan Arab ditahan. Sumber: QuranEnc.com. Tidak ada naskah respons yang dibawa ke Git. Sebelum rilis perlu pemeriksaan ulang katalog, versi, izin, data lengkap, pembuka, digest tiap surah, kredit di semua permukaan, CORS dari origin tujuan dan keputusan edisi. Hadis dan tafsir tetap tidak aktif.

## Data, keamanan dan pemulihan

`teman-ramadhan-private` menyimpan satu struktur versi 1 per pemilik dalam object store `owners`. Nilai dan operasi pending berubah dalam transaksi IndexedDB yang sama. Akses diperiksa sebelum, selama dan setelah transaksi. Penyimpanan akun terpisah dari tamu, bukan enkripsi pada perangkat. Logout menutup akses aplikasi dan mempertahankan antrean akun. Pengguna dengan akses penuh ke profil browser bisa membaca data setempat. Konfigurasi publik, sesi dan data pribadi tidak di-cache oleh worker.

Migrasi terdahulu `20260207032955` gagal 42P07 setelah migrasi fitur lengkap. [Perbaikan kompatibilitas](../../supabase/migrations/20260207032955_c5dbeaab-ad48-4e29-aa7c-cae9dd22c34f.sql) mempertahankan identitas dan isi lama serta menyelaraskan kolom refleksi dan trigger. Jangan memutar ulang migrasi historis pada database bersama. [Migrasi baru](../../supabase/migrations/20270101000100_private_records.sql) memakai transaksi, kunci primer pemilik dan kunci catatan, pemeriksaan sesi aktif, RLS, foreign key cascade, dan receipt unik per operasi. Periksa orphan dan variasi skema sebelum validasi FK lama yang berstatus `NOT VALID`.

`private_apply` mengunci satu pemilik, memeriksa versi dasar dan menangani maksimal 64 operasi. Bukti pengiriman menyimpan digest permintaan dan hasil tanpa isi. Replay dengan payload berbeda ditolak. Pada konflik, ambil versi terkini dan pertahankan salinan lokal hingga pilihan eksplisit. `private_changes` membaca halaman maksimal 200, termasuk tombstone. Retry otomatis dibatasi 8 percobaan dengan jeda bertambah hingga 60 detik. Pemilik dapat mencoba lagi. `private_legacy` menyaring 15 tabel, ditambah cache dan pending lokal terikat pemilik saat ekspor. Data lama tetap tersedia lewat arsip, tanpa migrasi otomatis ke struktur baru. `private_delete_account` membutuhkan konfirmasi dan sesi aktif. Uji penghapusan hanya pada pengguna sintetis. Relasi storage, retensi backup, pencabutan token dan kebijakan Auth terkelola belum diverifikasi di luar harness.

**Latihan pemulihan.** Jalankan skrip PostgreSQL di bawah dengan database baru dalam memori. Pastikan kegagalan transaksi tidak meninggalkan skema separuh jadi. Buka arsip fisik di instance baru. Cocokkan satu baris dasar, ulangi ID yang sudah diterima, putar ulang log pascabackup dan perubahan klien lama. Cocokkan kunci, nilai, versi, tombstone, akses A/B dan data lama. Jika berbeda, hentikan promosi dan pertahankan kedua salinan. Sebelum rollback aplikasi sungguhan, hentikan penulis yang inkompatibel, simpan antrean dan backup, verifikasi replay dan ekspor dengan versi sebelumnya di salinan terisolasi. Jangan menghapus skema atau menurunkan versi IndexedDB secara paksa. Operasi yang sudah mendapat ACK mungkin sudah keluar dari perangkat. Tanpa log atau PITR, backup lama saja tidak menjamin pemulihan. Pemilik backend perlu membuktikan retensi, periode kehilangan yang dapat diterima dan waktu pemulihan sebelum rilis.

### Review dan perbaikan

| Dampak dan lokasi | Reproduksi dan tindakan | Hasil |
|---|---|---|
| Tinggi · [antrean lama](../../src/lib/offline-sync.ts) | 550 mutasi unik menyisakan 500. Hilangkan pemangkasan dan periksa ulang isolasi kunci. | 550 bertahan, J4 menguji jalur aktif hingga SQL. |
| Tinggi · [jadwal](../../src/lib/time/schedule.ts) dan [kalender](../../src/lib/time/season.ts) | Reviewer C mengulang 64 panggilan identik dan publisher menggantung. Tambah deadline 8 detik dan satu permintaan per konteks aktif. Review ulang menemukan subscriber dengan signal masih terpisah. | 64 menjadi 1, pembatalan satu pemanggil tidak menghapus hasil pemanggil lain. Konfirmasi awal mengalahkan estimasi baru. |
| Tinggi · [store](../../src/lib/private/index.ts) dan [auth](../../src/hooks/useAuth.tsx) | Respons ber-ID benar namun isi berbeda dapat menghapus antrean. Identitas cache bisa dibaca sebelum verifikasi. Periksa nilai JSON termasuk urutan field, sesi dan binding. | ACK salah tetap pending. Sesi tidak cocok ditolak. Tes penghapusan saat cleanup gagal sempat merah ketika diedit. Reviewer mengulang setelah koreksi dan lulus. |
| Tinggi · [SQL](../../supabase/migrations/20270101000100_private_records.sql) | Dua receipt masih berisi teks jurnal lama setelah hapus. Lepaskan nilai dari ledger dan periksa sesi pada SELECT langsung. | Nol salinan teks pada receipt uji, retry operasi lama memberi hasil awal tanpa memulihkan baris terhapus. Sesi salah membaca nol baris. |
| Tinggi · [pemulihan](../../src/pages/JourneyPage.tsx) | Satu jenis jurnal rusak menghalangi ekspor. Pisahkan tombol ekspor dari pemuatan ringkasan. | WebKit memulihkan seluruh enam entri. Envelope versi tak dikenal tetap utuh dan ditolak. |
| Privasi · [worker](../../public/sw.js), [headers](../../public/_headers), [fungsi](../../supabase/functions/boundaries_test.ts) | Batasi cache ke daftar aset publik. Hapus log detail, path sensitif dan relay vendor bebas. Batasi konfigurasi pada GET same-origin. | Dua tes Deno lulus. Relay lama memberi 410. CSP diuji dari server lokal. Worker menolak aset private/no-store dan mempertahankan cache aplikasi lain. |
| Kompatibilitas keyboard | Fokus Tab pertama WebKit jatuh pada tombol. Uji akses kontrol dengan Tab lalu fokuskan tautan dan aktifkan dengan Enter. | Rute Catat terbuka pada kedua mesin. Urutan lengkap keyboard belum dinilai. |

## Pengukuran dan anggaran

Windows lokal. Waktu berikut hasil pengamatan dan tidak menetapkan SLA.

- Basis gagal lint 24 error. Dua suite tidak dapat memuat environment, 10 tes lain lulus. JS keluaran awal 69 berkas 1.492.368 byte, precache 77 entri. Hasil build revisi kode 8 JS, 660.089 byte, precache 16 entri 783,13 KiB. Perubahan juga mencerminkan rute lama yang tidak dimuat.
- Chromium, lima konteks baru ke `/dashboard`, worker diblokir, jaringan luar ditolak. Waktu sampai tombol pertama di basis 386/213/220/263/212 ms, median 220 dan maksimum 386, 11 request dan 5 pengalihan login. Setelah integrasi 265/264/177/185/181 ms, median 185 dan maksimum 265, 7 request tanpa pengalihan. Halaman tujuan berbeda. Pada pengujian worker tersendiri tamu siap dalam 312 ms di Chromium dan 1.310 ms di WebKit, masing-masing satu sampel.
- [Burst](../../src/lib/time/burst.test.ts) menyimulasikan 64 pembacaan bersamaan pada satu service, kota dan tanggal, latensi sumber 12 ms. p50/p95 54/70 ms menjadi 33/34 ms pada pengukuran sebelum dan sesudah penggabungan. Sumber mati hanya boleh memakai cache sesuai konteks dan umur. Tidak ada uji beban eksternal atau deduplikasi lintas perangkat.
- J4 satu putaran lokal pada revisi kode, 10 pemeriksaan identitas harness, 13 RPC tulis dan 23 halaman baca. Antre offline 1.668 ms, putus pascacommit 49 ms, restart dan retry 252 ms, konflik dan resolusi 125 ms, penghapusan dan konvergensi 74 ms. Angka meliputi JavaScript dan database lokal. Pembacaan ulang seluruh akun dan penyalinan struktur IndexedDB per transaksi perlu dipantau pada riwayat besar.

### Model biaya 30 hari

Asumsikan semua pengguna aktif harian, 25% memakai akun. Per akun per hari ada 3 sesi pendek, total 12 siklus verifikasi dan baca, 3 verifikasi pembukaan serta 6 tulis terpisah. Itu 33 request, 12 pembacaan rata-rata 64 baris × 512 byte, 6 mutasi × 1,5 KiB penyimpanan inkremental termasuk estimasi indeks dan receipt. Retensi model satu bulan. Skenario D1 memperkirakan empat penulisan baris termasuk indeks per mutasi. Transfer hanya payload pembacaan akun. Unduhan aset awal sekitar 0,8 MB per pemasangan sebelum kompresi, panggilan penerbit, Auth, respons tulis, header, backup dan retry di luar transfer tersebut.

| Pengguna | Akun | Request/hari | Baca baris/hari | Tulis baris/hari jika D1 | Tambahan DB/30 hari | Transfer baca/30 hari |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 25 | 825 | 19.200 | 600 | 6,91 MB | 0,295 GB |
| 1.000 | 250 | 8.250 | 192.000 | 6.000 | 69,12 MB | 2,95 GB |
| 10.000 | 2.500 | 82.500 | 1.920.000 | 60.000 | 691,2 MB | 29,49 GB |
| 100.000 | 25.000 | 825.000 | 19.200.000 | 600.000 | 6,91 GB | 294,91 GB |

[Supabase Free](https://supabase.com/pricing) mencantumkan 50.000 MAU, 500 MB database, 5 GB egress dan jeda setelah seminggu tidak aktif. [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) mencantumkan 100.000 request per hari dan 10 ms CPU per invocation. [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) mencantumkan 5 juta baris dibaca dan 100.000 ditulis per hari, 5 GB total, indeks ikut dihitung. Workers dan D1 hanya pembanding bila jalur akun dipindahkan.

Target tambahan Rp0 di luar domain dan VPS mungkin untuk 100–1.000 pengguna pada model sempit ini. Pada 10.000, estimasi Supabase melewati ruang dan transfer. Pada 100.000, pembanding Cloudflare juga melampaui batas. Kuota bisa dipakai proyek lain. Usulan operasi saat proyeksi mencapai 80% adalah tahan perluasan, kurangi polling idle, ukur delta sync dan cache legal, lalu hitung ulang. Di batas, pertahankan pencatatan lokal dan antrean, tampilkan kegagalan jujur dan jangan membeli layanan otomatis. Belum ada pembatas berbasis tagihan atau kapasitas VPS yang dijamin.

## Alat, metode dan reproduksi

Lingkungan pengujian Node 24.22.2, npm 11.19.1, Deno 2.9.10. Docker tidak aktif. [PGlite](https://pglite.dev/docs/) 0.6.4 menjalankan PostgreSQL lokal dengan schema Auth minimal. fake-indexeddb 6.2.9 memungkinkan simulasi dua store. playwright-core 1.66.1 memakai browser nyata terisolasi. Ketiganya dependensi pengembangan berlisensi Apache-2.0, tanpa layanan berbayar. Router 7.18.8, Vite 6.4.6, Vitest 4.1.12, jsdom 28.1 dan typescript-eslint 8.79 memperbaiki advisori atau kompatibilitas. Paket tersebut memakai lisensi MIT. Override glob 15 untuk sucrase dan workbox-build memakai BlueOak-1.0.0. Gunakan npm sesuai lockfile yang diuji. Bun tidak diperbarui. Node 20 pada konfigurasi CI lokal lama belum diuji. Audit npm awal 40 temuan termasuk 4 kritis turun menjadi 0 pada pemeriksaan ulang.

Dari worktree engineering bersih tanpa environment privat, jalankan perintah berikut secara terpisah. `npm ci` hanya untuk instalasi terisolasi. Browser pengujian dipasang melalui CLI playwright-core jika belum ada. Jangan memakai dev server dengan konfigurasi publik bawaan untuk pengujian akun. Harness browser membuat konfigurasi sementara di loopback dan menolak jaringan di luar origin itu. Set `PROOF_DIR` ke direktori lokal kosong di luar Git bila menginginkan screenshot sintetis.

```powershell
npm ci --ignore-scripts --no-fund --no-audit
npm audit --audit-level=low
npm run test -- src/lib/offline-sync.test.ts
npm run test -- --no-cache src/lib/time src/lib/journey src/test/acceptance
npm run test -- --reporter=verbose src/lib/time/burst.test.ts
npx --no-install tsc -p tsconfig.app.json --noEmit
npx --no-install tsc -p tsconfig.node.json --noEmit
npm run ci
deno check --no-lock supabase/functions/equran-proxy/index.ts supabase/functions/public-config/index.ts
deno test --no-lock supabase/functions/boundaries_test.ts
node scripts/check-worker.mjs
node scripts/private/verify.mjs
node scripts/private/two-clients.mjs
node scripts/browser.mjs
git diff --check 4161a23..HEAD
$env:OPENSPEC_TELEMETRY='0'
Push-Location -LiteralPath docs
try {
  npm exec --yes --ignore-scripts --package=@fission-ai/openspec@2.5.0 -- openspec validate ramadan-core --type change --strict --no-interactive
} finally {
  Pop-Location
}
```

`npm run ci` menjalankan `validate:env`, `check:rls` statis, lint, Vitest dan build. Hasil pada kode terintegrasi 22 file dan 111 tes lulus. Tes antrean lama 3 lulus. Kedua typecheck lulus. Pemeriksaan fungsi, worker, PostgreSQL, dua klien, browser dan OpenSpec di atas lulus lokal. Hasil pemeriksaan SQL statis hanya sinyal dasar. Bukti akses menggunakan role authenticated dan anon dalam transaksi dengan klaim sesi sintetis. Akun admin di harness hanya menyiapkan fixture dan mengaudit hasil internal.

Superpowers dipakai lewat bootstrap dan playbook lokal untuk eksplorasi, rencana, worktree, pembagian paralel, eksekusi, TDD, diagnosis, review dua arah, verifikasi dan penyelesaian branch. Skill Matt Pocock grill-me, grill-with-docs, grilling, domain-modeling, improve-codebase-architecture, codebase-design dan tdd dipakai untuk kasus batas serta kontrak. [pstack](https://github.com/cursor/plugins/tree/main/pstack/skills) diterapkan manual dari panduan resmi karena tidak tersedia sebagai skill lokal. Experience-first dan redesign-from-first-principles menguji kebutuhan login dan jam cadangan. Architect dan multi-phase-plan memisahkan kontrak. Autonomous-run dan session-pickup memulihkan pekerjaan dari diff. Interrogate dan prove-it-works memeriksa kegagalan dan bukti. BMAD dipakai manual melalui sembilan fase proyek, dengan fase desain tetap berjalan terpisah. OpenSpec memakai proposal yang ada, eksplorasi, implementasi dan verifikasi strict. Arsip menunggu penerimaan.

Native A `waktu_konten` dan B `data_privat` mengerjakan domain, C `uji_independen` menulis acceptance, C baru `audit_independen` memeriksa hasil tanpa menulis. Permintaan routing Sol high untuk A/B, Luna max untuk C dan Astra medium untuk audit mengikuti prioritas mandat. Identitas backend aktual dan effort efektif tidak dapat diverifikasi secara independen. Model utama dipertahankan. Agent utama mengintegrasikan, meninjau dan menjalankan ulang tes. Semua lane sudah menyerahkan hasil.

### Kendali Git

Pemeriksaan pertama mencakup branch, remote, index, pemanggil, tes terkait, diff dan jalur terpilih sebelum tiap commit. Pemeriksaan kedua mencakup titik dasar, aturan branch, PR aktif, hooks, deployment, workflow, pesan dan isi seluruh commit keluar, termasuk penghapusan, serta validasi pada SHA bersih. Keluaran build, database, screenshot dan naskah penerbit tidak ikut dikirim. Tidak ada workflow terlacak pada basis ini. Berkas CI lama di workspace awal diabaikan Git. Hasil dry-run, push dan kecocokan SHA remote dilaporkan terpisah setelah verifikasi kandidat dokumentasi ini.
