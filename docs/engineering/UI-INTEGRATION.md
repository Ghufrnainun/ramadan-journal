# Panduan integrasi UI

Batas kerja tetap [fase 01](../FASE.md) dan K09. Halaman di branch engineering memakai komponen yang sudah ada dan kontrol fungsional sementara. Nama rute di bawah menjelaskan pemanggil saat ini. Pilihan navigasi dan tampilan akhir menunggu tim desain. Lihat [laporan](FINAL-REPORT.md) dan [checkpoint](PROGRESS.md).

## Aliran aplikasi

Produksi

```ts
src/main.tsx
  → App → AuthProvider → useAuth().privateStore
    → JourneyPage → loadSession(store, journey, now, selectedDate, periods)
      → store.snapshot() → journey.snapshot(day, state)
      → VerifiedCityPicker → defaultCityIndex → store.put('city', id)
      → VerifiedSchedule → AbortController → ScheduleService.load → nextScheduleEvent
      → seasonForDay → seasonDay
      → Tracker / JournalEditor / Goals → createJourney(store) → IndexedDB
      → Reading → VerifiedReader → ReaderService → sumber terverifikasi
      → Archive → session.history / latestSeasons → journey.recap
      → Account → export / importGuest / legacy / resolve / deleteAccount
    → createPrivateStore → supabasePrivateRemote → SDK → RPC PostgreSQL
```

Tes

```ts
scripts/browser.mjs → dist di loopback → Chromium / WebKit
  → AuthProvider → SDK → Auth dan PostgREST sintetis → PGlite
  → JourneyPage → IndexedDB browser → worker dari build
src/test/acceptance
  → layanan yang sama → jam dan respons penerbit sintetis → fake-indexeddb
scripts/private/two-clients.mjs
  → dua createPrivateStore → dua sesi → public.private_apply / private_changes
```

## Kontrak tindakan

- [Pemilik](../../src/hooks/useAuth.tsx) membatasi setiap handle. Tahan tampilan ketika `isLoading` atau store belum ada. Pakai store dari context, lepaskan subscription saat unmount dan kosongkan state formulir ketika pemilik berubah. Jangan ambil user ID dari URL. Akun baru terikat sesudah verifikasi SDK. Startup offline tanpa identitas terverifikasi membuka ruang tamu. Kembali online dan muat ulang untuk memulihkan sesi. Antrean akun tetap terpisah. Penolakan sesi menutup akses akun. Jika SDK gagal keluar dan sesi masih ada, tampilkan `logout-failed` dan beri kesempatan mencoba lagi. Jangan menyatakan pengguna sudah keluar.
- [Sesi](../../src/lib/journey/session.ts) membaca bahasa, kota, zona, tanggal, entri, versi, target, riwayat, status dan konflik dari satu transaksi `store.snapshot()`. `date` berbentuk YYYY-MM-DD menurut zona IANA kota atau perangkat bila belum ada kota. Parameter `?date=` memilih tanggal catatan. Perubahan kota tidak menulis ulang zona dan musim asli catatan. Gunakan `formatFor('id' | 'en')` untuk tanggal, jam, plural, angka dan galat.
- [Hari ini](../../src/components/dashboard/VerifiedSchedule.tsx) di `/dashboard`. Pencarian kosong tidak memilih kota. Tampilkan nama, negara, wilayah, zona, sumber, revisi, lisensi dan perubahan GeoNames. Hasil kosong berarti belum didukung. Contoh `defaultCityIndex.get('1627896')` memberi Semarang, ID, Asia/Jakarta. Simpan ID hanya sesudah pilihan eksplisit. Hak GPS tidak dibutuhkan.
- `ScheduleService.load(city, day, signal)` menghasilkan `available` dengan `schedule.events`, `source`, `method`, `revision` dan `saved`, atau `held` bila profil belum ditinjau, atau `unavailable` dengan alasan. Buat `AbortController` per permintaan dan panggil `request.abort()` saat konteks berubah. Abaikan hasil dari instance layanan sebelumnya. Cek `expiredSchedule(schedule, clock)` setiap detik untuk hasil tersimpan, termasuk saat jam perangkat mundur. Tenggat transport dan pembacaan respons bersama adalah delapan detik. Ikuti batas terpendek antara umur profil dan `max-age` setelah memperhitungkan `Age`. Jangan gunakan kembali respons `no-cache` atau `no-store` saat offline. Hilangkan jam ibadah, pengingat dan hitungan jika tidak valid. Tawarkan ulang saat gagal. Setelah Isya hanya gunakan jadwal esok yang sesuai. Jam sipil tetap mengikuti zona kota.
- `createSeasonService({ profiles, regionalRevisions }).load(region, hijriYear)` memisahkan estimasi dan keputusan awal/akhir. Pasok hasil valid sebagai `periods` ke [JourneyPage](../../src/pages/JourneyPage.tsx). Jangan pilih otoritas dari bahasa. Tampilkan asal dan status. `seasonDay` menentukan hari, malam, Idulfitri dan syarat finalisasi. Aplikasi tidak memuat profil publik atau periode contoh secara otomatis.
- [Tracker dan jurnal](../../src/components/journey/Records.tsx) di `/tracker` dan `/reflection`. Tanpa entri puasa berarti belum dicatat. `ongoing`, `completed`, `not-fasting` hanya berubah lewat aksi. Alasan dan mood opsional. Setiap salat, tarawih, tadarus dan sedekah memiliki kunci per hari. Tracker meneruskan versi masing-masing entri dan `versions.origin` ke `save` atau `remove`. Untuk alasan, pertahankan versi saat mulai mengetik. Setelah simpan atau urungkan, tampilkan nilai tersimpan. Membaca atau melewati Maghrib tidak menyelesaikan aktivitas. Saat mulai mengetik, pertahankan `day` beserta zona dan kunci `?date=` ke tanggal itu. Ambil `versions` awal dari `journey.snapshot(day)` dan teruskan ke `saveDraft` atau `saveJournal`. Keduanya memeriksa identitas ruang simpan `origin`. `null` berarti mengharapkan entri kosong. `saveJournal` memeriksa kedua versi dan menghapus draf dalam transaksi yang sama. Untuk hapus gunakan `journey.remove(day, kind, versions[kind], versions.origin)`. Jika tab lain sudah mengubah versi, pertahankan teks yang sedang diedit. Pisahkan tombol simpan draf dan jurnal. Setelah draf tersimpan, muat kembali saat membuka tanggal itu. Teks yang belum disimpan perlu disalin sebelum pindah halaman atau menutup tab.
- `/goals` memanggil `setGoal(day, id, {title, target, paused}, expectedVersion, versions.origin)`. Saat menambah, gunakan `null` sebagai versi awal. Untuk perubahan dan `removeGoal(seasonId, id, expectedVersion, versions.origin)`, gunakan versi target saat mulai menyunting. Jika tab lain mengubahnya, jaga teks agar bisa disalin dan tolak tindakan dari versi lama. Jeda dan lanjutkan di tab yang sama mempertahankan suntingan. Gunakan ID yang sama saat mengedit, menjeda dan melanjutkan. Target positif dan bulat. `goals(null)` mengakses target tanpa musim. Arsip lama bisa dibuka dari pengaturan. `canUndoOn(day)` membatasi urungkan ke konteks yang cocok. Urungkan hanya berlaku selama asal dan versi semua entri yang terlibat masih sama. Bila ditolak, baca ulang keadaan terkini.
- `/stats` dan `/calendar` memakai [Archive](../../src/components/journey/Archive.tsx). Riwayat tanggal dari sesi tetap ada saat musim kosong. Pilih revisi terbaru setiap musim melalui `latestSeasons(periods)`. `recap(period)` memerlukan konfirmasi dan 29 atau 30 hari. Terapkan `seasonDay(period, today)?.canFinalize` sebelum menampilkannya. Data tidak terpetakan, draf dan tanggal di luar periode dikecualikan dari total. Aturan tanggal juga berlaku bagi target. Revisi kalender tidak menghapus target lama. Riwayat mengambil tanggal dari kunci dan memvalidasi isi saat dibuka. Entri rusak di musim yang dipilih menahan rekap. Hanya angka agregat pribadi. Tidak ada aksi publikasi.

Contoh sintetis untuk satu pemilik aktif

```ts
const journey = createJourney(store);
const day = { date: '2026-02-19', zone: 'Asia/Jakarta', seasonId: null };
await journey.save(day, 'fasting', { state: 'ongoing' });
const { versions } = await journey.snapshot(day);
await journey.saveJournal(day, { text: 'Synthetic note' }, versions);
const entries = await journey.getDay(day);
// entries.fasting.state === 'ongoing'
```

## Bacaan dan hak konten

[Reading](../../src/components/journey/Reading.tsx) di `/quran` dan `/bookmarks` menyimpan posisi serta penanda. [VerifiedReader](../../src/components/VerifiedReader.tsx) memakai `loadIndex`, `listEditions` dan `loadPassage`. Contoh `{ surah: 2, ayah: 142, arabicEdition: 'quran-uthmani' }` memberi global 149, juz 2. Pilihan terjemahan menambah `translationEdition: { id, version }`. Ganti bahasa antarmuka tanpa mengganti edisi. Posisi rusak menampilkan galat dan jalur ekspor.

Teks berstatus `available` harus utuh. Pertahankan `dir="rtl" lang="ar"` untuk Arab, kredit, sumber, versi, bahasa, judul, penerbit dan catatan kaki. Kredit wajib tepat **Sumber: QuranEnc.com** pada setiap tampilan terjemahan termasuk cuplikan jika kelak ada. Penanda terjemahan memuat referensi, kunci, versi dan kredit yang sama. Layanan memeriksa ulang versi setelah membaca teks tanpa identitas versi. Jika izin dicabut atau edisi ditarik, jangan tampilkan salinan lama. Jangan merender HTML dari penerbit. Saat katalog kosong, versi berganti, izin belum ada, 403, 429, timeout atau offline, pertahankan posisi dan tampilkan status. Ulangi atas aksi pengguna. Dilarang mengganti bahasa, edisi atau sumber diam-diam. Respons `no-store` tidak masuk penyimpanan. Paket Arab offline memerlukan bukti distribusi dan kecocokan digest. Pembacaan paket yang macet melepaskan pemanggil setelah delapan detik atau saat dibatalkan. Build ini tidak membawa naskah, audio atau materi bersyarat.

## Simpan, sinkronkan dan pulihkan

[Pengaturan](../../src/components/journey/Account.tsx) di `/settings` menyediakan ekspor JSON privat, lihat arsip lama, login, pilihan impor, konflik dan penghapusan. Tamu memakai ruang browser yang sama sampai data lokal dihapus. Beri tahu pengguna perangkat bersama dan anjurkan menyimpan ekspor di tempat aman. Berkas ekspor tidak terenkripsi.

| Status | Arti dan tindakan |
|---|---|
| `local` | Tersimpan di IndexedDB tamu. Tidak ada salinan server otomatis. |
| `pending` | Akun menunggu pengiriman atau pembacaan awal. Tampilkan jumlah tertunda. |
| `synced` | Pembacaan terakhir selesai dan tidak ada operasi tertunda. |
| `failed` | Pertahankan antrean. Coba lagi saat online atau masuk kembali dengan akun sama bila sesi habis. |
| `conflict` | Tampilkan dua versi hanya kepada pemilik. `store.resolve(conflict.operationId, choice, conflict.remote)` memeriksa versi yang ditampilkan dan versi server lagi. Nilai `choice` adalah `local` atau `remote`. Bila berubah, minta pemilihan ulang. |
| `quota`, `storage`, `stale` | Jangan menyatakan sukses. Biarkan teks bisa disalin, lalu ulangi setelah ruang tersedia atau versi diperiksa. |
| `deletion-blocked` | Penghapusan dibatalkan. Akun dan ekspor tetap dapat diakses. Periksa relasi checklist lama lintas pemilik secara terotorisasi sebelum mencoba lagi. |
| `invalid-record`, `corrupt` | Coba lagi dan sediakan ekspor bila struktur penyimpanan masih dapat dibaca. Jangan timpa skema yang tidak dikenal. |

`importGuest(false)` membiarkan data terpisah. `importGuest(true)` menyalin versi tamu yang belum diimpor dan mempertahankan sumber. Jika isi sudah identik, impor tidak menambah operasi atau konflik. Ekspor akun memerlukan jaringan dan mencakup arsip lama, pending dan konflik. Batalkan unduhan atau tampilan arsip saat `stale`. Ini juga berlaku saat ruang akun berubah di tengah permintaan. Penolakan sesi saat membaca, memilih versi atau menghapus akun menutup akses melalui context. `clearLocal(true)` hanya ditawarkan kepada tamu. `deleteAccount(true)` perlu konfirmasi, verifikasi sesi dan jaringan. Jelaskan status retensi cadangan yang belum diketahui. Tidak ada pemulihan otomatis dari JSON atau jaminan pemulihan tamu setelah data browser dihapus.

Pertahankan label formulir, urutan keyboard, status baca, pesan galat, penanda halaman aktif, `aria-busy` dan preferensi pengurangan gerak. Pengujian teks 200% terbatas pada halaman awal. Validasi pembaca layar, target sentuh, perangkat nyata dan desain akhir masih terbuka.
