# Rencana kerja berdasarkan fase

[Indeks](README.md) · [Workflow](WORKFLOW.md) · [Daftar pekerjaan](openspec/changes/ramadan-core/tasks.md)

**Posisi sekarang** — 01 aktif. Draf kontrak dan skenario di bawah membantu eksplorasi. Belum ada fase lanjutan yang dinyatakan lulus. Urutan ini tidak memakai tenggat kalender. Tim boleh menyiapkan bukti independen sambil menunggu referensi atau jawaban sumber.

| Fase dan penanggung jawab | Pekerjaan dan hasil | Syarat lanjut |
|---|---|---|
| **01 Desain** · fasilitator dan desainer | Eksplorasi [design system, mobile dan web](DESAIN.md), bandingkan navigasi dan cara menampilkan perjalanan, telaah tugas nyata | Alternatif dan kekurangan terdokumentasi, pemilik memilih arah, tugas utama terbaca pada HP dan desktop. Tenun opsional. |
| **02 Spesifikasi** · produk dan peninjau | Cocokkan keputusan, istilah dan [proposal](openspec/changes/ramadan-core/proposal.md) dengan hasil desain. Lengkapi keadaan kosong, pemulihan, cakupan data dan akses | Setiap kemampuan inti punya skenario berhasil dan gagal, pemilik keputusan, serta padanan pengujian. Validasi format lulus. |
| **03 Kelayakan** · teknis dan konten | Audit sumber, izin, format API, zona, OAuth, cache, kemampuan PWA, akses akun lama dan anggaran. Uji kandidat secara terisolasi bila sudah masuk mandat teknis. | [Lembar hasil](API-RISET.md) terisi untuk sumber inti. Ada batas wilayah, jalur pemulihan, alasan pilihan dan opsi cadangan. Bila belum layak, revisi cakupan terkait. |
| **04 Arsitektur dan rencana** · arsitek dan reviewer | Bandingkan perubahan minimum, migrasi bertahap dan penggantian menyeluruh. Pecah tugas menurut pemanggil, pemilik dan data. | Ada pilihan tertulis, penanggung jawab kontrak, urutan, rencana pengujian, pemulihan dan batas biaya. |
| **05 Fondasi** · engineering | Satu alur tipis dari kota ke jadwal, satu dari catatan lokal ke akun uji. Siapkan bahasa, penyimpanan terisolasi, aksesibilitas dan pengujian. | Dua alur berjalan pada build target dan data uji. Pemisahan akun dan kegagalan koneksi terbukti. |
| **06 Fitur** · engineering dan desain | Lengkapi per irisan menurut urutan di bawah, tinjau perubahan kecil, bandingkan dengan desain yang dipilih. | Setiap syarat inti punya bukti. Tandai fitur bersyarat yang tidak siap sebagai dinonaktifkan. |
| **07 Integrasi dan QA** · reviewer independen | Jalankan [matriks validasi](VALIDASI.md), uji perangkat, beban, akses data, koreksi kalender dan pemulihan. | Tidak ada penghalang kritis terbuka. Hasil mencantumkan revisi, cakupan dan pengecualian. |
| **08 Beta dan rilis** · pengelola rilis | Uji pengguna terbatas, tinjau galat, latih rollback dan catat keputusan wilayah serta fitur. Rilis publik memerlukan mandat terpisah. | Bukti beta, pemulihan dan penanggung jawab insiden tersedia. Perluasan berhenti bila indikator gagal. |
| **09 Evaluasi** · produk dan operasi | Lacak masalah, periksa rekap 29/30 hari, akses arsip, biaya dan umpan balik anonim. | Rangkuman pelajaran, keputusan pertahankan atau hentikan dan daftar eksperimen berikut tersimpan. |

## Urutan implementasi untuk diuraikan pada fase 04

| Irisan | Bergantung pada | Area lama yang harus ditinjau | Bukti hasil |
|---|---|---|---|
| I1 Kota, kalender dan waktu | metode dan sumber disetujui | src/lib/api/equran.ts, src/lib/prayer-times.ts, src/lib/ramadan-dates.ts, src/components/dashboard | Tidak ada jam pengganti lintas kota, tanggal atau zona |
| I2 Tamu dan penyimpanan | kebijakan privasi dan data | src/App.tsx, src/lib/app-state.ts, src/lib/offline-sync.ts | Buka tanpa login, tulis, tutup, temukan kembali |
| I3 Akun dan pemulihan | I2, pemetaan akun lama | src/hooks/useAuth.tsx, src/hooks/useProfile.ts, supabase/migrations | Impor dipilih pengguna, akun kedua tetap kosong, konflik terpulihkan |
| I4 Tracker dan jurnal | I1, I2, kemudian verifikasi dengan I3 | src/pages/TrackerPage.tsx, src/pages/ReflectionPage.tsx, src/hooks/useFastingLog.ts, src/hooks/useRamadanGoals.ts | Koreksi hari lama, target dijeda, tulisan tetap privat |
| I5 Quran | I2 dan edisi lolos | src/pages/QuranPage.tsx, src/hooks/useReadingProgress.ts, src/lib/bookmarks.ts | Lanjut ayat benar setelah muat ulang dan offline |
| I6 Perjalanan dan rekap | I3, I4, I5 | src/pages/StatsPage.tsx, src/lib/share-card.ts | Satu musim saja, ekspor aman, tanpa isi jurnal otomatis |
| I7 Kualitas lintas alur | I1–I6 | vite.config.ts, public, src/test dan build hasil pilihan fase 04 | Pembaruan PWA tidak membuang antrean, uji perangkat dan bukti pemulihan |

I1 dan I2 bisa dipersiapkan independen setelah kontrak waktu lokal disepakati. I5 dapat maju tanpa menunggu I4. Satu penanggung jawab mengatur perubahan bersama pada routing, versi data dan cache. Nama file di tabel menunjukkan titik audit saat ini, bukan kewajiban mempertahankan struktur lama.
