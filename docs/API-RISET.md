# Studi penyedia · keputusan masih terbuka

[Kontrak internal](API.md) · [Status fase](FASE.md)

**Belum ada pemenang.** Status “kandidat” berarti layak diperiksa. Dokumentasi penerbit tidak membuktikan dukungan operasional, kemitraan, izin untuk setiap aset, atau kualitas data di lokasi pengguna. Catatan berikut berasal dari pembacaan dokumentasi dan repo, tanpa pengujian langsung endpoint baru.

## Daftar pendek per kebutuhan

| Kebutuhan | Kandidat atau pembanding | Uji penentu |
|---|---|---|
| Kota dan zona | Katalog kota [eQuran](https://equran.id/apidev) untuk Indonesia. Untuk luar Indonesia, bandingkan katalog wilayah berizin dengan pilihan kota manual. | Nama sama di negara berbeda, ejaan lokal, zona IANA dan hak menyimpan daftar. Lokasi presisi tidak wajib. |
| Jam Indonesia dan imsakiyah | [eQuran](https://equran.id/apidev), pembanding jadwal rujukan setempat | Bulan Gregorian yang memotong Ramadan, tanggal penuh, metode GET/POST per endpoint, format respons, dan asal jam imsak. |
| Jam internasional | [AlAdhan](https://aladhan.com/prayer-times-api) dan opsi perhitungan perangkat [Adhan JS](https://github.com/batoulapps/adhan-js) | Metode wilayah, Asar, DST, lintang tinggi, hari berikutnya. Perhitungan lokal hanya calon pembanding sampai tervalidasi. Tidak ada pemilihan fallback diam-diam. |
| Periode Ramadan | Status dari otoritas yang diakui per wilayah, data imsakiyah dan kalender estimasi sebagai pembanding | Tuliskan otoritas per wilayah, sumber revisi, penanganan perbedaan lokal dan tanggal belum pasti. Kalender otomatis tanpa koreksi tanggal oleh pengguna memerlukan mekanisme koreksi di sisi layanan. |
| Teks Arab, surah, juz | [Quran Foundation](https://api-docs.quran.foundation/) dan [eQuran](https://equran.id/apidev) | Kelengkapan 114 surah, pemetaan juz dan penomoran, tanda baca, izin offline dan akses produksi. Pastikan kredensial tidak masuk bundle. |
| Terjemahan dan tafsir | [QuranEnc](https://quranenc.com/en/home#devs_api), Quran Foundation, eQuran per edisi | Cocokkan ID dan EN secara terpisah. Periksa bahasa tafsir, nomor versi, catatan kaki dan mekanisme koreksi. Jangan anggap tafsir tersedia karena terjemahan tersedia. |
| Hadis | [HadeethEnc](https://hadeethenc.com/en/home#downloads), bandingkan asal koleksi lama | Identitas kitab, penjelasan, nomor, derajat bila disediakan, penerjemah dan versi. Tahan item tanpa rujukan yang cukup. |
| Doa dan dzikir | eQuran untuk doa dan sumber di balik integrasi lama untuk dzikir | Audit sumber naskah, jumlah pengulangan, kategori serta hak penggunaan. Jangan mengganti naskah yang belum lolos review. |
| Audio | Periksa lisensi per rekaman dan qari dari katalog kandidat | Hak streaming, dukungan pemutaran dan gangguan jaringan. Tunda tanpa izin yang jelas. Tidak ada unduh massal. |
| Sesi dan data | Google melalui integrasi lama atau alternatif teruji. Bandingkan Supabase saat ini dengan Workers, Hono dan D1. | Pisahkan keputusan identitas, API dan database. Buktikan pemetaan ID, akses antaruser ditolak, pemulihan, biaya dan ekspor. |
| Pengingat | Web Push atau pengingat saat aplikasi aktif | Izin per jenis, perubahan zona, duplikasi, perangkat tertutup dan pembatalan. [Suara mengikuti kebijakan perangkat](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification). Jangan menjanjikan alarm sahur. |

## Email IslamHouse · menunggu balasan

[Panduan penerbit](https://github.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub) mengizinkan penyimpanan offline dan publikasi ulang dengan syarat. [Kebijakan QuranEnc](https://quranenc.com/en/home#devs_api) juga mensyaratkan teks utuh, penerbit, sumber, versi, penanganan koreksi dan pembaruan. Periksa lisensi tambahan setiap edisi atau media. Tidak ada klaim mitra resmi. Buku, artikel dan podcast tetap di luar scope.

| Yang perlu dikonfirmasi | Dampak keputusan |
|---|---|
| Edisi ID dan EN yang direkomendasikan, tafsir, ID stabil, cara memetakan ayat dan catatan kaki | Menentukan edisi uji, format atribusi dan contoh tampilan |
| Versi, pemberitahuan koreksi, pembaruan parsial, format data dan frekuensi pembaruan | Menentukan proses validasi, penggantian cache dan rollback |
| Batas pemakaian, respons kuota, akses produksi, mirror internal dan aturan penyimpanan perangkat | Menentukan biaya serta kelayakan akses offline |
| Redaksi kredit, penggunaan logo dan batas penggunaan komersial per materi | Menentukan cara menampilkan sumber. Jangan memakai logo mitra sebelum jelas. |

Sambil menunggu, gunakan data sintetis berlabel, uji tampilan sumber yang panjang, dan susun pembanding independen. Saat balasan masuk, ringkas hal yang boleh dipublikasikan, catat pertanyaan yang belum terjawab dan perbarui status hanya pada kategori terkait. Jangan menyalin email mentah. Jika tidak ada balasan, lanjutkan berdasarkan izin tertulis yang sudah jelas atau kandidat lain yang lolos. Tahan materi yang haknya belum jelas.

## Prosedur pembandingan di fase 03

1. Catat kebutuhan, negara, bahasa, edisi, URL dokumentasi, ketentuan, autentikasi, kuota, pemilik peninjauan dan tanggal pengecekan. Buat catatan terpisah untuk setiap kombinasi. Jangan menyimpan secret.
2. Siapkan data acuan independen. Contoh lokasi uji adalah Semarang, Makassar, Jayapura, London saat perubahan DST, dan Tromsø untuk nilai yang tidak tersedia. Uji juga kota ambigu, zona perangkat berbeda, pergantian hari dan musim 29/30. Hasil satu kota tidak mewakili satu negara.
3. Uji permintaan minimal yang diizinkan. Simpan status, metode, bentuk field dan contoh yang boleh disimpan. Bandingkan seluruh baris sampel, dokumentasikan selisih menit dan alasannya. Jangan menutup selisih sistematis dengan rata-rata. Jika belum dapat dijelaskan, tahan wilayah itu.
4. Simulasikan respons kosong, salah tanggal, bahasa hilang, 429, timeout dan versi ditarik secara lokal. Jangan membebani server pihak ketiga dengan uji beban. Ukur cache dingin dan hangat secara terpisah.
5. Uji dua profil beban internal, penggunaan biasa dan lonjakan menjelang berbuka. Hitung permintaan per pengguna aktif setelah cache, operasi baca/tulis termasuk indeks dan retry, ukuran data per akun dan transfer. Bandingkan angka terukur dengan [kuota Workers](https://developers.cloudflare.com/workers/platform/pricing/), [kuota D1](https://developers.cloudflare.com/d1/platform/pricing/) dan [batas operasi](https://developers.cloudflare.com/d1/platform/limits/). Jangan menyamakan jumlah request dengan kapasitas pengguna.
6. Gugurkan kandidat yang gagal ketepatan, hak penggunaan, privasi atau anggaran. Di antara yang lolos pilih cakupan, keandalan, kesederhanaan pembaruan dan beban pemeliharaan terbaik. Jika tak ada yang lolos, kurangi cakupan dan dokumentasikan status tidak tersedia.

### Format hasil per kandidat

| Bidang | Catatan yang harus terisi sebelum dipilih |
|---|---|
| Identitas | Kebutuhan, kandidat, edisi, wilayah, versi, tanggal, pemeriksa |
| Bukti | Tautan ketentuan dan atribusi, contoh berizin, acuan independen, hasil dan selisih |
| Operasi | Kuota, biaya, umur cache, p50/p95 beserta jumlah sampel, kegagalan, pembaruan dan pemulihan |
| Putusan | Belum diuji, ditahan, lolos terbatas, dipilih atau ditolak. Sertakan alasan, cakupan, pemicu evaluasi ulang dan pihak yang memutuskan. |
