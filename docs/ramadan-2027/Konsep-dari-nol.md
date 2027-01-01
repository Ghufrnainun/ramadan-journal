# Konsep dari nol • Usulan untuk diskusi

> Referensi historis. Untuk Teman Ramadhan, ikuti [panduan aktif](../KEPUTUSAN.md).

**Janji produk** — Buka aplikasi, tahu waktu penting berikutnya di kotamu, lanjutkan kegiatan yang kamu pilih, dan simpan hal yang ingin kamu ingat selama Ramadan.

Pengguna utama untuk diuji adalah orang yang sering mengecek waktu dan sesekali ingin melanjutkan bacaan atau mencatat kegiatan. Asumsi ini belum divalidasi. Jika hasil wawancara menunjukkan mayoritas hanya ingin jadwal, sederhanakan halaman pertama lagi.

## Mulai dari kejadian sehari-hari

| Momen | Pertanyaan pengguna | Respons paling kecil yang berguna |
|---|---|---|
| Bangun sahur | Kapan imsak dan Subuh di sini? | Bedakan kedua jam, sertakan kota, tanggal dan sumber jadwal. |
| Siang | Kemarin aku berhenti baca di mana? | Tombol lanjut ke ayat terakhir. Jika belum ada penanda, tawarkan pilih surah. |
| Menjelang buka | Berapa lama lagi dan jam berapa tepatnya? | Tampilkan sisa waktu serta jam Maghrib. Bila jadwal tak valid, hentikan hitungan dan beri pilihan perbaiki kota atau coba lagi. |
| Setelah berbuka | Apa yang ingin kusimpan hari ini? | Aksi ringkas untuk memperbarui catatan. Menulis dan pengingat tetap pilihan. |
| Terlewat sehari | Bagaimana cara mengoreksi kemarin? | Pilih tanggal dari riwayat. Pastikan tanggal sasaran terlihat sebelum menyimpan. |
| Setelah Ramadan | Apa yang ingin kubaca lagi? | Arsip per musim, ekspor dan rekap pribadi dengan pratinjau sebelum berbagi. |

## Uji tiga tujuan navigasi

1. **Hari Ini** berisi kota dan tanggal, waktu berikutnya, akses jadwal lengkap, satu aktivitas lanjutan dan tombol Catat. Informasi berubah mengikuti waktu, tetapi lokasi tombol tetap. Bila tidak ada riwayat, jangan menampilkan statistik kosong.
2. **Quran** berisi lanjut baca, daftar surah dan juz, pencarian, pembaca, terjemahan dan penanda. Tindakan membuka ayat tidak otomatis menyelesaikan target tadarus. Bila membaca jarang digunakan, uji memindahkan Quran ke pintasan sebelum mempertahankan tab ini.
3. **Jurnal** menampung kalender, catatan ibadah per tanggal, tulisan pribadi opsional, koreksi, dan rekap. Pengguna boleh hanya memakai tracker tanpa pernah menulis. Uji nama Riwayat jika kata Jurnal membuat orang mengira wajib menulis.

**Catat** adalah tombol yang membuka pilihan singkat dari Hari Ini maupun tanggal yang sedang dibaca. Mulai dengan puasa, tadarus, tarawih dan tulisan bebas. Pilih catatan, simpan, tampilkan status lokal atau tersinkron, dan sediakan urungkan. Tidak perlu formulir untuk semua kegiatan sekaligus.

**Lainnya** belum punya tugas tunggal. Kota dan jadwal dibuka dari bagian waktu. Profil memuat akun, pengingat, privasi, sinkronisasi dan bantuan. Materi yang relevan seperti doa berbuka bisa hadir pada waktunya. Jika daftar konten pilihan berkembang dan dicari berulang, baru uji Jelajahi untuk doa, dzikir, resep, audio dan kegiatan lokal.

## Yang diuji sebelum menambah fitur

- Hilangkan ajakan refleksi sore dari beranda dasar. Sediakan Tulis catatan di Jurnal kapan saja. Jika pengguna meminta bantuan, tawarkan pertanyaan opsional setelah mereka membuka editor. Hindari menampilkan isi jurnal di beranda bersama.
- Pisahkan belum diisi, sedang berpuasa, selesai berpuasa dan tidak berpuasa. Jangan mengubah waktu atau data menjadi kesimpulan tentang ibadah. Alasan tidak diperlukan. Jangan jadikan skor harian atau streak sebagai ukuran keberhasilan pengguna.
- Tanpa koneksi, tampilkan asal dan tanggal jadwal tersimpan. Jika tidak tersedia, jangan mengganti kota diam-diam. Catatan yang belum terkirim harus dapat dibedakan dari yang sudah masuk akun.
- Simpan resep, podcast, direktori UMKM dan berbagi sebagai hipotesis kampanye. Uji satu per satu dengan orang yang benar-benar memasak, mencari konten atau berjualan. Setiap tambahan perlu pemilik konten, alasan untuk kembali dan cara mengukur manfaat.

## Hubungan dengan rencana lama

[Master plan awal](Masterplan.md) memuat usulan lima tujuan dan akun opsional. [Draf lain](../superpowers/specs/2027-01-01-ramadan-2027-rework-design.md) memakai empat tab, login wajib dan mempertahankan framework. Tiga [studi FigCraft](Hari-Ini.figcraft) membandingkan tampilan setelah masuk. Tidak ada keputusan login baru dari studi ini. Preferensi teknis terbaru tetap Cloudflare tanpa Vercel dan Next.js jika sesuai. Mulai dari nol berlaku untuk konsep produk. Semua keputusan tentang migrasi dan data lama tetap terpisah.

Langkah validasi selanjutnya adalah menguji Hari Ini tanpa pertanyaan refleksi, dengan tiga tujuan navigasi dan tombol Catat. Pertahankan komponen hanya jika membantu pengguna menyelesaikan tugas yang bisa mereka jelaskan sendiri.
