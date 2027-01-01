# Desain: Rework MyRamadhanku untuk Ramadan 1448 H / 2027

> Referensi historis. Untuk Teman Ramadhan, ikuti [panduan aktif](../../KEPUTUSAN.md).

Status: **draft, menunggu persetujuan**
Tanggal: 1 Januari 2027

Penanda: **[Lo]** = keputusan dari pemilik project. **[Usulan]** = pilihan penulis desain, silakan dikoreksi.

## 1. Tujuan

- **[Lo]** Rework dan redesign app supaya siap dipakai Ramadan Februari 2027.
- **[Lo]** Targetnya publik.
- **[Lo]** Login tetap wajib.
- **[Usulan]** Janji utama app: *buka app, langsung tahu sekarang waktunya apa dan ibadah apa yang belum dicatat.*

Alasan pribadi di balik rework dan hal yang paling mengganggu dari versi lama belum disebutkan. Kalau ada, bagian 6 perlu disesuaikan.

### Berhasil kalau

1. Jadwal di app sama dengan eQuran untuk kota dan tanggal yang dites.
2. User baru sampai ke Beranda dalam dua layar setelah login.
3. Mencatat puasa hari ini cukup satu ketukan dari Beranda.
4. Pengingat sahur masuk di HP asli saat app ditutup, atau app jujur bilang fitur itu tidak tersedia.
5. Data Ramadan 2026 milik user lama tetap ada dan tidak tercampur ke hitungan 2027.

### Gagal kalau

- App menampilkan jam imsak atau maghrib yang salah tanpa peringatan.
- Data ibadah user hilang.
- Ada perubahan besar setelah 1 Februari.

### Tidak dikerjakan

Mode tamu, fitur sosial, leaderboard, AI, aplikasi native, login selain Google, ganti framework, dan fitur ibadah baru.

## 2. Kondisi sekarang

Dicek 1 Januari 2027 lewat kode, build lokal, dan API langsung. Tampilan belum dicek di browser.

| Temuan | Bukti |
|---|---|
| Build, type check, dan 16 test lolos | Dijalankan lokal dengan upgrade Vite 6 yang belum di-commit |
| CI gagal di lint | 24 error `no-explicit-any` |
| Imsakiyah rusak | App memakai POST, proxy live membalas 405. GET dengan query string membalas 200 |
| Jam sholat memakai baris tanggal 1 | `prayer-times.ts` mencocokkan `tanggal` dengan `YYYY-MM-DD`, padahal API mengirim angka. Tanggal lengkap ada di `tanggal_lengkap` |
| Gagal API menampilkan jam Jakarta tanpa peringatan | `getFallbackPrayerTimes()` |
| Pengingat hilang di production | `sw.js` buatan `vite-plugin-pwa` menimpa `public/sw.js` |
| Ramadan dianggap mulai jam 07.00 WIB | `new Date('YYYY-MM-DD')` dibaca sebagai UTC |
| Streak memakai tanggal UTC | `streak.ts` memakai `toISOString()`, jadi sebelum 07.00 WIB masih tanggal kemarin |
| Statistik mencampur semua tahun | `StatsPage.tsx` tidak menyaring tanggal |
| Tahun lama masih tertulis | `CalendarStep.tsx` 2026, `LandingPage.tsx` 1447H |

## 3. Pendekatan

### Cakupan rework

| Pilihan | Untung | Rugi |
|---|---|---|
| Tulis ulang semua | Struktur bersih | Waktu habis untuk membuat ulang fitur yang sudah jalan |
| **Pertahankan data dan fitur, ganti pengalaman inti (diusulkan)** | Perubahan terasa, risiko data kecil | Sebagian kode lama tetap ada |
| Cuma perbaiki bug | Paling aman | Tidak menjawab keinginan redesign |

### Cara masuk

Dipilih **login wajib dengan onboarding pendek [Lo]**. Alternatifnya login opsional (lebih mudah dicoba, tapi butuh penggabungan data) dan jadwal terbuka dengan tracker wajib login.

### Pengingat

| Pilihan | Untung | Rugi |
|---|---|---|
| Timer di service worker (sekarang) | Tanpa server | Berhenti saat browser mematikan service worker |
| **Web Push dari server (diusulkan)** | Bisa masuk saat app ditutup | Butuh tabel, cron, kunci VAPID. iPhone harus memasang app ke Home Screen |
| File kalender `.ics` | Tanpa server | Perilaku alarm tergantung app kalender |

Web Push diuji dulu lewat percobaan kecil. Kalau belum stabil di HP asli sampai **24 Januari**, pakai `.ics`.

## 4. Paket A: fondasi (4–10 Januari)

### Jadwal

- Imsakiyah diambil dengan GET `imsakiyah?provinsi=…&kabkota=…`. Tanggalnya dibaca dari `tanggal_masehi`.
- Jadwal sholat dicocokkan lewat `tanggal_lengkap`. Tidak ada lagi fallback ke baris pertama.
- Tipe TypeScript disamakan dengan respons API.
- Jadwal satu bulan disimpan lokal per kota, supaya tetap terbaca offline.
- Kalau API gagal: pakai simpanan untuk kota dan tanggal yang sama. Kalau tidak ada, tampilkan "Jadwal belum bisa dimuat" dan tombol coba lagi. **Jangan pernah memakai jam kota lain.**
- Kota yang tidak dikenali meminta user memilih ulang, bukan otomatis menjadi Jakarta.

### Tanggal Ramadan

- Sumber utama: `mulai`, `selesai`, `hijriah`, dan `status` dari API imsakiyah. Tabel di `ramadan-dates.ts` jadi cadangan.
- Selama `status` masih `perkiraan`, tampilkan label "Perkiraan".
- User bisa mengganti tanggal mulai di Pengaturan, karena awal puasa bisa berbeda. Kalau tanggal selesai kosong, dihitung 30 hari.
- Tanggal pribadi hanya berlaku kalau selisihnya maksimal 3 hari dari tanggal Ramadan tahun berjalan. Dengan begitu, tanggal 2026 otomatis diabaikan tanpa menghapus data.
- Semua hitungan hari memakai tanggal lokal perangkat dan satu fungsi bersama di `ramadan-dates.ts`.
- Tarawih bisa dicatat sejak malam sebelum 1 Ramadan.

### Data dan CI

- Statistik, streak, dan kartu bagikan hanya menghitung rentang Ramadan berjalan. Data tahun lama tidak dihapus.
- Target ibadah disaring dengan tanggal dibuat: target sebelum 1 Januari 2027 tidak tampil sebagai target tahun ini.
- 24 error lint diperbaiki dengan tipe yang benar, bukan dimatikan.
- Upgrade Vite 6 yang sudah ada di branch ini diselesaikan lebih dulu.
- `/api-test` hanya tersedia di mode development.

## 5. Paket B: masuk dan onboarding (17–20 Januari)

```text
Landing → Login Google → 1. Pilih kota → 2. Pengingat (boleh dilewati) → Beranda
```

- Sambutan, tanggal Ramadan, dan pilihan modul dihapus dari onboarding. Bahasa default Indonesia, semua modul aktif.
- Landing menunjukkan manfaat app sebelum tombol login. Halaman demo dipertahankan.
- Izin notifikasi baru diminta setelah user menyalakan pengingat.
- User lama yang sudah selesai onboarding tidak mengulang.
- Google menolak login dari browser bawaan sebagian app seperti Instagram. Kalau terdeteksi, tampilkan petunjuk "Buka di Chrome/Safari" dan tombol salin link.

## 6. Paket C: redesign (desain 11–16 Januari, bangun 20–27 Januari)

### Navigasi

Empat tab di HP: **Beranda, Quran, Catat, Lainnya**. Desktop memakai kelompok yang sama di sidebar. Semua alamat halaman lama tetap berfungsi.

| Tab | Isi |
|---|---|
| Beranda | Waktu berikutnya dan catatan hari ini |
| Quran | Baca, lanjutkan bacaan, hafalan, bookmark |
| Catat | Puasa, tarawih, tadarus, sedekah, sholat sunnah, refleksi |
| Lainnya | Dzikir, doa, hadits, kalender, target, statistik, pengaturan |

### Beranda

```text
Semarang                          Ramadan hari ke-5

Buka puasa 1j 12m lagi
Maghrib 18:07                     Lihat semua jadwal

Hari ini
[✓] Puasa
[ ] Tarawih
[ ] Tadarus        Lanjut Al-Baqarah 142

Beranda      Quran      Catat      Lainnya
```

| Waktu | Yang paling menonjol |
|---|---|
| Sebelum Ramadan | Hitung mundur ke 1 Ramadan dan ajakan memasang app |
| Tengah malam sampai imsak | Sisa waktu sahur |
| Imsak sampai maghrib | Sisa waktu buka dan catatan puasa |
| Maghrib sampai tengah malam | Tarawih, tadarus, lalu refleksi |
| Idul Fitri, 7 hari | Rekap Ramadan dan kartu bagikan |

Status puasa memakai pilihan yang sudah ada di tracker. Mengetuk "Puasa" mencatat puasa penuh. Pilihan lain, termasuk tidak puasa, dibuka dari menu di barisnya tanpa bahasa yang menghakimi.

### Tampilan

- Arah visual ditentukan lewat 2–3 mockup Beranda pada 11–16 Januari. Warna dan font belum dikunci di dokumen ini.
- Mobile dulu, minimal lebar 360px. Teks jam harus terbaca jelas saat gelap.
- Memenuhi kontras WCAG AA, target sentuh minimal 44px, dan mendukung reduced motion.
- Layar yang didesain ulang: Landing, onboarding, Beranda, Quran, Catat, dan Lainnya. Halaman lain hanya menyesuaikan navigasi dan gaya dasar.

## 7. Paket D: pengingat (percobaan 11–13 Januari, selesai 24 Januari)

- Jenis tetap empat: sahur, buka, sholat, refleksi. Semua mati secara default.
- Default sahur 45 menit sebelum imsak. Buka tepat saat maghrib.
- Service worker dibuat dari satu sumber saja, dengan `injectManifest` dari `vite-plugin-pwa`. `public/sw.js` lama dihapus.
- Server menyimpan langganan per perangkat dengan RLS. Cron di Supabase memicu Edge Function setiap menit untuk mengirim pengingat yang jatuh tempo.
- Setiap pengingat hanya dikirim sekali. Langganan yang sudah tidak aktif dihapus.
- Zona waktu mengikuti kota user: WIB, WITA, atau WIT.
- App selalu menyarankan alarm HP sebagai cadangan sahur.

Syarat: akses untuk memasang migration, secret, cron, dan function di project Supabase. Ini harus dipastikan sebelum percobaan dimulai.

## 8. Pengujian

- **Unit test:** format respons API, pencocokan tanggal, batas hari di WIB/WITA/WIT, tanggal 2026 yang tersimpan, sahur hari pertama, hari ke-29/30, dan penyaringan tahun.
- **Alur lengkap:** user baru, user lama dengan data 2026, offline lalu online, dan API mati.
- **Jadwal:** bandingkan minimal Semarang, Jakarta, Makassar, dan Jayapura dengan eQuran.
- **HP asli:** satu Android dan satu iPhone untuk login, pemasangan, dan pengingat.
- **Setiap paket:** `npm run ci` harus lolos.

## 9. Rilis

| Tanggal | Kegiatan |
|---|---|
| 1–3 Jan | Setujui desain ini |
| 4–10 Jan | Paket A, rilis sendiri karena memperbaiki jadwal yang salah |
| 11–16 Jan | Mockup dan percobaan Web Push |
| 17–27 Jan | Paket B, C, dan D |
| 28–31 Jan | Beta 5–10 orang, lalu rilis publik |
| 1–7 Feb | Hanya bugfix, cek hasil sidang isbat |
| 8 Feb | Perkiraan 1 Ramadan 1448 H |
| Selama Ramadan | Bugfix, pantau Sentry, kumpulkan masukan |

Kalau waktu mepet, yang dikurangi lebih dulu: redesign Landing, lalu Quran, lalu Web Push diganti `.ics`. Paket A tidak boleh dikurangi.

Tiap paket punya rencana kerja dan branch sendiri.

## 10. Diserahkan ke pelaksana

Struktur komponen, nama file baru, format cache lokal, skema tabel langganan, dan detail animasi, selama memenuhi aturan di atas.
