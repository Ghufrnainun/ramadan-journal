# Hari Ini • Riset dan eksplorasi awal

> Referensi historis. Untuk Teman Ramadhan, ikuti [panduan aktif](../DESAIN.md).

**Keputusan yang perlu diuji** — Saat seseorang membuka aplikasi selama Ramadan, apakah ia ingin mengecek waktu, melanjutkan sesuatu, atau mencatat sesuatu? Tiga layar di bawah menguji prioritas yang berbeda. Struktur produk yang diusulkan setelah eksplorasi ada di [Konsep dari nol](Konsep-dari-nol.md).

![Tiga alternatif dari kiri ke kanan, Langit Semarang, Ritme dan Lembar harian](Perbandingan.png)

[Sumber FigCraft](Hari-Ini.figcraft) · [A](A-Semarang.png) · [B](B-Ritme.png) · [C](C-Lembar.png) · [Master plan awal](Masterplan.md) · [Draf repo sebelumnya](../superpowers/specs/2027-01-01-ramadan-2027-rework-design.md)

## Yang diteliti

Riset meja dari halaman produk, panduan penerbit, contoh layar dan deskripsi toko aplikasi. Fitur yang disebut di bawah adalah keterangan penerbit. Belum ada pengujian langsung aplikasi kompetitor, wawancara, data penggunaan atau pengukuran retensi. Klaim kualitas jadwal dan ketersediaan regional belum diuji.

| Produk | Bukti yang relevan | Implikasi bagi Hari Ini |
|---|---|---|
| [Pillars](https://thepillarsapp.com/) dan [tracker](https://thepillarsapp.com/prayer-tracker-app) | Contoh layar membedakan jadwal dari riwayat salat. Tracker mendukung pencatatan tiap salat. | Di A, tampilkan jam utama sekaligus jam lain. Batasi centang pada area catatan agar waktu dan status tidak tertukar. |
| [Muslim Pro Journal](https://support.muslimpro.com/help/en/articles/journal) | Catatan ibadah, suasana hati, target dan refleksi singkat berada dalam satu fitur. Refleksi saat entri pertama bersifat opsional. | Sediakan tempat menulis atas inisiatif pengguna. Tidak ada bukti di sumber ini bahwa orang membutuhkan pertanyaan setiap sore. |
| [NU Online Super App](https://app.nu.or.id/) | Jadwal lokal, Quran, tafsir, doa dan layanan lain tersedia dalam satu ekosistem Indonesia. | Jangkauan fitur bisa luas. Untuk rilis awal, letakkan fungsi pendukung pada konteks pemakaiannya dan uji apakah masih mudah ditemukan. |
| [umma](https://play.google.com/store/apps/details?hl=id&id=com.muslim.android) | Listing memuat jadwal, pendidikan, komunitas serta penanda bacaan. | Ambil pola kembali ke bacaan. Tunda umpan konten selama kebutuhan editorial dan moderasi belum terjawab. |
| [Ramadan Rhythm](https://apps.apple.com/ma/app/ramadan-rhythm-30-day-planner/id6844010060) | Sasaran harian, catatan singkat, pilihan 29/30 hari dan pengisian tanggal sebelumnya. | Uji pemilihan tanggal di B. Simpan target sebagai pilihan pribadi. Hindari menilai ibadah dengan satu skor. |

## Referensi desain lintas kategori

- [Weather di iPhone](https://support.apple.com/guide/iphone/check-the-weather-iph1ac0b35f/26/ios/26) memasangkan lokasi, nilai saat ini dan informasi menurut waktu. A menerapkannya pada jarak menuju berbuka dan jadwal setempat. Ilustrasi perbukitan serta masjid beratap tumpang dibuat dengan vektor untuk studi ini.
- [Things](https://culturedcode.com/things/support/articles/2803577/) menunjukkan cara memecah daftar dengan judul kelompok. B menguji pemisahan tanggal dan baris catatan dengan status di sisi yang konsisten. Skala matahari hanya ilustrasi, perlu dihilangkan atau diberi pemetaan waktu yang benar bila dipakai.
- [Day One](https://dayoneapp.com/guides/tips-and-tutorials/creating-entries-in-day-one-for-ios/) menghubungkan tanggal, pilihan aktivitas dan pintasan untuk mulai menulis. C menguji tanggal sebagai judul halaman dan pintasan kembali ke bacaan. Motif ranting serta buku dibuat untuk studi ini.

Tidak ada aset aplikasi rujukan yang ditempel. Kemiripan yang disengaja sebatas pola umum berupa daftar, tanggal, jadwal dan pintasan. Perbandingan ini terbatas pada layar yang dirujuk.

## Cara membaca desain

Frame 390 × 844. Skenario ilustratif yang sama pada 5 Ramadan, Semarang, pukul 16.55, Maghrib 18.07 WIB, Al-Baqarah ayat 142. Semua waktu contoh untuk perbandingan hierarki. Jangan digunakan sebagai jadwal ibadah. Centang Puasa pada sore hari ambigu dan perlu diganti dengan status sedang berpuasa jika pola ini diteruskan.

| Studi | Kelebihan yang diharapkan | Risiko yang perlu diukur |
|---|---|---|
| A • Langit Semarang | Bisa menjawab waktu berbuka serta jadwal lain tanpa membuka layar kedua | Ilustrasi memakai ruang cukup besar. Lanjut baca kurang tegas. |
| B • Ritme | Mudah membetulkan catatan hari sebelumnya dan membedakan status | Singkatan waktu, titik tanggal dan skala dapat disalahartikan. Uji tanggal yang aktif. |
| C • Lembar harian | Judul bacaan serta tombolnya mudah ditemukan, cukup ruang untuk konteks pribadi | Waktu berbuka lebih kecil dan opsi mengubah status belum eksplisit. |

Empat tab, jumlah 1 dari 3 dan pertanyaan refleksi sengaja dibuat serupa untuk perbandingan awal. Ketiganya masih bisa dibuang. File berisi tiga desain statis yang dapat diedit, tanpa simulasi interaksi atau sinkronisasi.

## Rencana validasi

Tunjukkan satu layar dulu, acak urutan A/B/C di antara peserta. Tanyakan apa yang langsung dipahami setelah lima detik. Minta mereka menemukan waktu berbuka dan kota, melanjutkan ayat terakhir tanpa mencatatnya sebagai selesai, serta mengubah status puasa kemarin. Jangan membocorkan nama menu. Catat ketukan pertama, waktu, kesalahan dan alasan.

Setelah tugas utama, tanyakan apa yang ingin disimpan malam nanti. Bandingkan versi dengan dan tanpa ajakan refleksi, lalu lihat apakah pengguna memilih menulis atas kemauan sendiri. Uji pada lima orang sebagai putaran awal, termasuk pengguna yang tidak berpuasa dan pengguna HP sederhana. Target awal empat dari lima orang berhasil tanpa arahan untuk setiap tugas inti. Satu salah tafsir jadwal sudah cukup untuk meninjau ulang penanda kota dan tanggal.

Sebelum memilih desain, periksa juga kondisi sahur, sesudah berbuka, belum ada riwayat, jadwal tidak tersedia, perangkat offline, lebar 360 px, pembesaran teks dan penggunaan satu tangan di HP nyata. Penilaian saat ini hanya berdasarkan hasil render dan struktur layer.
