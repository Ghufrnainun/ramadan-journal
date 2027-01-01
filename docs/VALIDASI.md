# Validasi, bukti dan keputusan rilis

[Indeks](README.md) · [Rencana fase](FASE.md) · [Tugas](openspec/changes/ramadan-core/tasks.md)

**Status awal.** Dokumen ini mendefinisikan pemeriksaan yang diperlukan. Seluruh hasil aplikasi di tabel masih belum diuji untuk rework. Validasi format OpenSpec tidak membuktikan kelulusan produk.

## Matriks penerimaan

| ID | Acuan | Percobaan dan syarat lulus | Bukti minimum |
|---|---|---|---|
| V01 | [Jadwal](openspec/changes/ramadan-core/specs/daily-time/spec.md) · I1 | Uji WIB, WITA, WIT, zona perangkat berbeda, tengah malam, kota ambigu, pergantian kota saat request berjalan dan respons salah tanggal. Semua jam cocok dengan sumber yang ditetapkan, atau ditandai tidak tersedia. | Sampel acuan per wilayah, perbandingan tanggal dan gambar keadaan gagal |
| V02 | Kalender · I1 | Uji perkiraan ke konfirmasi, pergantian bulan, malam pertama, sepuluh malam terakhir dan keputusan akhir 29 atau 30 hari. Koreksi tidak memindahkan catatan asli. | Tabel jam lokal, revisi dan hasil |
| V03 | [Tamu](openspec/changes/ramadan-core/specs/personal-records/spec.md) · I2 | Tolak lokasi, buka tanpa login, putuskan internet, simpan, tutup, buka dan ekspor. Saat kuota perangkat habis, draf tetap bisa disalin dan kegagalan jelas. | Rekaman uji dan hasil ekspor sintetis |
| V04 | Akun · I3 | Tamu menolak lalu menyetujui impor. Uji Google lama, akun A/B satu perangkat, dua perangkat satu akun, logout, sesi habis, akses lintas akun ditolak, retry, konflik, antrean lebih dari 500 perubahan unik, penghapusan dan restore. | Jumlah dan isi sebelum/sesudah per akun, tanpa kehilangan atau duplikasi |
| V05 | Tracker · I4 | Bedakan belum dicatat, berlangsung, selesai dan tidak puasa. Uji salat, tarawih, tadarus, sedekah, jurnal tanpa mood, ubah hari lalu, jeda target dan urungkan. | Catatan langkah, tanggal yang berubah dan status simpan |
| V06 | [Quran](openspec/changes/ramadan-core/specs/reading/spec.md) · I5 | Cari surah/juz, pilih terjemahan, buka ulang penanda tanpa koneksi, ganti edisi, cek teks dan sumber. Membaca tidak otomatis menyelesaikan target. | Nomor ayat dan edisi acuan, persetujuan peninjau konten |
| V07 | Aksesibilitas dan PWA · I7 | Browser biasa dan terpasang. Uji Android kelas bawah, iPhone Safari, tablet, desktop, RTL Arab dalam ID/EN, keyboard, pembaca layar, teks 200%, minim gerak, pembaruan saat offline. | Versi OS/browser, jenis perangkat, mode dan bukti per alur |
| V08 | [Perjalanan](openspec/changes/ramadan-core/specs/season-recap/spec.md) · I6 | Dua musim dalam satu akun, target tak terpetakan, tanpa aktivitas, pergantian musim, tanpa Tenun. Hitungan sesuai sampel manual. Rekap privat, kartu opsional hanya berisi pilihan yang sudah dipratinjau. | Contoh masukan dan hasil per musim, pratinjau tersanitasi |
| V09 | [Operasi dan API](API-RISET.md) | Simulasikan data salah, vendor mati dan lonjakan beban pada lingkungan sendiri. Catat batas akun aktual, cache, biaya dan galat. Tahan rilis bila kapasitas aman belum diketahui atau anggaran terlampaui. | Laporan dengan ukuran sampel, distribusi latensi, konsumsi dan batas cakupan |
| V10 | [Pemulihan](API.md) | Latih pemulihan backup pada lingkungan terisolasi. Pastikan versi klien lama, antrean serta data baru dapat direkonsiliasi sebelum kembali ke versi stabil. | Revisi asal/tujuan, hasil rekonsiliasi dan penanggung jawab |

## Pemeriksaan saat implementasi

1. Mulai dari satu tes regresi yang gagal untuk alasan yang dimaksud. Untuk basis saat ini, contoh pemeriksaan terarah adalah `npm run test -- src/lib/offline-sync.test.ts`. Tambahkan kasus yang belum ada sebelum mengklaim skenario tercakup.
2. Setelah perubahan relevan, jalankan `npm run lint`, `npx --no-install tsc -p tsconfig.app.json --noEmit`, `npm run test` dan `npm run build`. Periksa skrip lagi bila stack berubah. Untuk jalur Supabase, `npm run ci` juga memeriksa environment dan RLS. Jangan menyertakan nilai rahasia dalam laporan.
3. Verifikasi alur nyata dengan build yang akan dirilis. Bedakan pemeriksaan statis, data sintetis, staging, perangkat fisik dan produksi. Simulasi tidak membuktikan notifikasi sistem atau keberhasilan login nyata.
4. Untuk pengingat, uji izin ditolak, quiet hours, zona berpindah, jadwal kedaluwarsa, opt-out dan aplikasi tertutup. Jelaskan bila pengingat tidak tersedia. Untuk fitur opsional yang tidak lolos, nonaktifkan entri dan pastikan fungsi utama tetap berjalan.

## Keputusan rilis

- **Tahan** jika ada jam salah tanpa peringatan, akses silang, data hilang, angka musim tercampur, hak konten inti belum jelas, atau pemulihan belum terbukti. Bila masalah khusus wilayah, batasi wilayah itu secara eksplisit. Jangan menampilkan hitungan palsu.
- **Beta terbatas** setelah alur inti dan data akun aman untuk kelompok uji. Catat siapa yang memantau, cara melaporkan, indikator berhenti dan versi pemulihan.
- **Rilis** setelah bukti untuk cakupan yang dijanjikan lengkap, risiko disetujui, dan ada otorisasi publikasi. Simpan versi sebelumnya yang dapat dipulihkan. Tidak ada deployment otomatis dari checklist.
- **Insiden** hentikan perluasan, nonaktifkan jalur bermasalah, lindungi catatan perangkat, pulihkan layanan terverifikasi, periksa selisih, ulangi skenario terkait, lalu catat akar masalah dan perbaikan.

## Catatan bukti per putaran

Salin format berikut ke laporan di docs saat uji nyata berjalan.

| ID dan revisi | Perangkat / lingkungan | Masukan dan acuan | Harapan | Aktual dan bukti | Putusan | Risiko / pemilik |
|---|---|---|---|---|---|---|
| V… | … | … | … | … | Belum diuji | … |

Gunakan satu baris per kombinasi penting. Untuk kegagalan, sertakan cara reproduksi, tingkat dampak, revisi perbaikan dan hasil uji ulang. Simpan data pribadi dan material berlisensi terbatas di luar repositori.
