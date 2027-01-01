# Keputusan produk · Teman Ramadhan

[Kembali ke indeks](README.md) · [Skenario penerimaan](VALIDASI.md)

## Keputusan terkunci

| ID | Keputusan | Dampak |
|---|---|---|
| K01 | Personal Ramadan Journey dengan fondasi Ultimate Ramadan Utility | Setiap fitur harus membantu mengetahui waktu, menjalankan kegiatan, mencatat, atau mengingat perjalanan. Ukur kunjungan rutin 10–30 detik sebagai hipotesis, tanpa menghitung sesi membaca atau menulis panjang. |
| K02 | Utamakan orang yang ingin membangun kebiasaan. Pengguna yang hanya perlu jadwal tetap dilayani. | Pengunjung langsung mendapat manfaat. Pilih kota bila diperlukan. Jurnal tidak membutuhkan izin lokasi. |
| K03 | Web dan PWA, tamu bisa memakai fungsi dasar, Google untuk sinkronisasi | Instalasi, notifikasi dan login bersifat opsional. Bedakan data lokal dari data akun. Pengguna lama harus tetap bisa mengambil riwayat. |
| K04 | Jangkauan global, UI Indonesia dan Inggris, konten Arab dengan arah baca RTL | Validasi jadwal di Indonesia terlebih dahulu. Publikasikan cakupan yang terbukti per wilayah. Bahasa UI tidak menentukan zona waktu. Awal dan akhir mengikuti sumber otomatis wilayah, tanpa editor tanggal manual di rilis awal. |
| K05 | Pengalaman utama saat Ramadan, utilitas dan arsip tetap tersedia di luar musim | Persiapan, hari puasa, sepuluh malam terakhir, Idulfitri, lalu arsip. Pisahkan periode 29 dan 30 hari. Jangan menyalakan ulang pengingat lama tanpa memeriksa pilihan pengguna. |
| K06 | Pengguna mengendalikan target dan data pribadi | Tidak berpuasa tetap dapat mencatat kegiatan. Alasan tidak wajib. Tawarkan lanjut, sesuaikan atau jeda. Hindari skor kesalehan, hukuman streak atau publikasi otomatis. |
| K07 | Teman Ramadhan gratis. Kode publik, data pengguna privat. | Atribusi dan izin konten berlaku terpisah dari lisensi kode. Donasi atau sponsor opsional, tanpa ketergantungan pendapatan. |
| K08 | Hosting Cloudflare, tanpa Vercel. Target biaya rutin tambahan Rp0 di luar domain dan VPS yang sudah ada. | VPS bersama bukan kapasitas yang dijamin. Jangan pindahkan beban aplikasi lain. Next.js diutamakan, Hono dan D1 kandidat sampai uji kelayakan selesai. |
| K09 | Desain dahulu lewat FigCraft MCP. Kerja berbasis fase dan bukti. | Tidak ada jadwal pengerjaan menurut tanggal. BMAD menjadi referensi proses, OpenSpec untuk perubahan, skill dipilih sesuai pekerjaan. |

## Batas rilis

**Inti untuk menerima label rilis pertama.** Hari Ini dengan waktu setempat dan sumber, pencatatan puasa, salat, tarawih, tadarus dan sedekah, target sederhana, tulisan privat dengan mood opsional, Quran dengan pencarian surah/juz, terjemahan, penanda dan lanjut baca, riwayat per musim, rekap pribadi dasar. Sertakan akses tamu, Google, sinkronisasi teruji, ekspor dan penghapusan, PWA, akses offline inti, dua bahasa, aksesibilitas. Jangan menghapus dukungan lama sebelum ada cara aman mengambil datanya.

**Bersyarat, urutkan menurut manfaat.** Prioritas pertama Wrapped interaktif dan studi Tenun sesudah angka dasar benar. Berikutnya pengingat pilihan pengguna, doa dan dzikir terverifikasi, hadis, tafsir, audio streaming, hafalan, modul beranda yang bisa diurutkan atau disembunyikan, dan kartu berbagi setelah pratinjau. Jika bukti tidak cukup, sembunyikan bagian itu tanpa menghalangi fungsi inti. Jangan jadikan refleksi sore pertanyaan wajib.

**Tunda.** Tiga mode Quran, tajwid interaktif, qadha, kebiasaan bebas dengan banyak jenis pengukuran, editor widget, unduhan media besar dan video Wrapped. Simpan sebagai keputusan tunda, tanpa tiket implementasi aktif.

**Keluar dari produk.** Kitchen, resep, unggahan komunitas, trending, podcast, artikel, katalog, direktori UMKM, marketplace, fitur sosial, API publik developer, admin konten, enterprise, aplikasi native, widget homescreen native, streaming langsung, XP dan peringkat. Permintaan baru atas salah satunya harus menjelaskan kebutuhan, biaya pengelolaan dan fitur yang digeser.

## Keputusan yang belum dikunci

| Pertanyaan | Cara memutuskan | Fase |
|---|---|---|
| Empat tab atau Catat sebagai aksi? Apakah Tenun mudah dimengerti? | Bandingkan dua alur dengan skenario sama dan catat ketukan pertama | 01 |
| Bentuk status, tujuan tiap layar dan perilaku konflik | Tinjau skenario bersama pengguna dan tandai hasilnya dalam perubahan | 02 |
| Penyedia jadwal, cakupan dunia, hak konten | Uji respons, wilayah, izin, versi dan keadaan gagal | 03 |
| Pertahankan Vite/Supabase sementara atau pindah bertahap? | Uji kelayakan build, autentikasi, biaya, pemulihan dan data lintas akun | 03–04 |
| Layak membuka rilis ke publik? | Tinjau bukti kualitas dan jalur kembali | 07–08 |

Saat keputusan berubah, tambahkan ID, pilihan lama, alasan, dampak, bukti, dan tautan ke perubahan. Pertahankan riwayat agar keputusan terdahulu dapat ditelusuri.
