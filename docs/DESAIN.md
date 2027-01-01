# Brief fase 01 · eksplorasi terbuka

[Indeks](README.md) · [Keputusan produk](KEPUTUSAN.md)

**Belum ada arah visual terpilih.** Gunakan referensi pemilik saat tersedia. Tenun hanya satu ide yang boleh dieliminasi. Tidak ada kewajiban memakai ilustrasi masjid, kain, palet, gaya kaligrafi, jumlah tab, atau bentuk kartu tertentu. Prioritaskan informasi dan kenyamanan.

## Bahan pembanding

- [Riset kompetitor terdahulu](ramadan-2027/README.md), [pratinjau A/B/C](ramadan-2027/Perbandingan.png) dan [file FigCraft](ramadan-2027/Hari-Ini.figcraft) membantu membandingkan waktu, pencatatan dan bacaan. Tab Lainnya serta pertanyaan refleksi bukan persyaratan.
- [Studi beranda lain](../design/beranda-2027.figcraft), [ekspor](../design/beranda-2027.png) dan [studi Tenun](../design/tenun-ramadan.html) tetap referensi terpisah. Bandingkan Tenun dengan perjalanan berupa kalender sederhana atau cerita per hari. Nilai keterbacaan tanpa animasi, dukungan 29 hari dan kenyamanan orang yang tidak berpuasa.

## Tiga jalur eksplorasi

| Jalur | Yang dibuat di FigCraft | Pertanyaan yang harus dijawab |
|---|---|---|
| Design system | Beberapa pilihan tipografi Latin dan Arab, warna semantik, ikon, skala jarak, komponen waktu, tombol, kontrol status, input, pesan kesalahan, fokus, gerak dan mode minim gerak | Apakah informasi tetap dapat dipahami tanpa warna, animasi atau dekorasi? Apakah ayat Arab dan terjemahan sama-sama nyaman dibaca? |
| Mobile web dan PWA | Hari Ini pada lebar 360 dan 390, kondisi sempit 320, Catat satu tangan, Quran, Perjalanan, jurnal, pemilih kota, akun dan pemulihan | Apakah waktu terbaca sekilas, kontrol utama terjangkau dan keyboard tidak menutup tindakan simpan? |
| Web desktop dan tablet | Studi 768, 1280 dan 1440, perbandingan ringkasan dan detail berdampingan, lebar baca, navigasi keyboard, fokus dan perubahan ukuran | Informasi mana yang layak terlihat bersamaan? Apakah urutan penggunaan tetap sama saat ruang menyempit? |

Angka adalah ukuran studi awal. Pilih batas perubahan layout berdasarkan isi. Bandingkan setidaknya dua pendekatan interaksi, termasuk empat tujuan Hari Ini, Quran, Catat, Perjalanan dan alternatif Catat sebagai aksi. Jangan menambah menu kosong.

## Protokol eksplorasi

1. Kumpulkan sumber, tugas yang menarik, pola yang ingin diuji, hal yang harus dihindari, serta status izin aset. Jangan menganggap referensi sebagai desain final.
2. Gunakan FigCraft lewat MCP. Periksa folder yang dapat ditulis dan dokumen aktif. Buat revisi baru, pertahankan file lama. Simpan hasil baru di subfolder docs/desain saat eksplorasi dimulai. Jangan bergantung pada jalur lokal pribadi atau nomor port tetap.
3. Susun halaman referensi, alur, alternatif sistem, mobile, desktop, kondisi khusus dan review. Pakai teks, komponen serta vektor yang masih bisa diedit. Lampirkan ekspor dan identifikasi revisi.
4. Gunakan data contoh yang sama pada semua alternatif. Tandai jelas sebagai simulasi. Uji teks sumber panjang, terjemahan hilang, Ramadan diperkirakan, zona berbeda, jadwal tidak tersedia, belum ada aktivitas, sedang dan tidak berpuasa, offline, konflik, akun lama, data penuh, hari ke-29 dan Idulfitri.
5. Jalankan tugas tanpa memberi tahu tombol tujuan. Acak urutan alternatif. Rekam ketukan pertama, waktu, kesalahan, pemahaman, dan kutipan anonim. Usulan awal lima peserta merupakan uji kualitatif. Jangan menganggapnya representatif untuk semua wilayah.
6. Pilih pola berdasarkan bukti tugas. Ringkas keputusan, alasan menolak alternatif dan perubahan skenario OpenSpec. Prototipe visual tidak membuktikan sinkronisasi, API, alarm atau aksesibilitas perangkat nyata.

## Lembar uji

| Tugas | Bukti yang dicari | Tanda perlu revisi |
|---|---|---|
| Temukan kapan berbuka dan di kota mana | Kota, jam, zona dan asal jelas dalam sekali lihat | Pengguna menebak atau membaca jam contoh sebagai waktu aktual |
| Catat sedang berpuasa lalu ubah hari kemarin | Tanggal sasaran dan opsi batal terlihat | Puasa otomatis dianggap selesai atau hari yang salah berubah |
| Lanjut ayat terakhir dan kembali | Posisi baca tetap, pencatatan tadarus terpisah | Pengguna mengira membuka ayat menyelesaikan target |
| Simpan tulisan saat offline | Pengguna dapat menyebut di mana tulisan tersimpan | Pengguna mengira data sudah masuk akun |
| Tinjau rekap pribadi | Dapat membedakan catatan pribadi dan yang akan dibagikan | Hari kosong dianggap hukuman atau isi privat bocor |

Catat untuk tiap sesi revisi, ukuran, bahasa, tugas, langkah aktual, kesalahan dan tindakan perbaikan. Satu salah tafsir waktu, privasi atau status simpan perlu ditinjau sebelum memilih arah. Bandingkan kejelasan, kenyamanan, aksesibilitas, karakter dan biaya implementasi secara terpisah.
