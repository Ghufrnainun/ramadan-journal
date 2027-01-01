# Teman Ramadhan · Long run engineering

**Satu mandat untuk implementasi, integrasi, pengujian, dan review.** Gunakan di thread engineering terpisah yang membuka root repositori `ramadan-journal`. Membaca atau mengulas dokumen ini saja tidak mengaktifkan pekerjaan.

## Cara menjalankan

Kirim blok ini sebagai pesan pertama. Tidak perlu menyalin isi lain atau menggabungkannya dengan prompt lama.

```text
Gas. Baca dan jalankan docs/engineering/LONG-RUN.md sampai seluruh pekerjaan yang bisa dikerjakan tanpa desain selesai, terintegrasi, dan diuji. Saya mengizinkan perubahan kode aplikasi, backend, dependensi yang diperlukan, migrasi dan database lokal terisolasi, tes serta dokumentasi sesuai batas di file itu. Mandat ini mengizinkan engineering berjalan paralel dengan fase desain. Gunakan native subagents A, B, C sesuai peran dan prioritas model di file itu bila tersedia. Jangan ganti model utama. Agent utama boleh commit dan push ke branch kerja setelah dua tahap pemeriksaan di bagian 8. Buat commit kecil per perubahan yang bermakna. Jangan sentuh desain, data asli, layanan produksi, branch utama, PR, merge, atau deploy. Mulai sekarang, lanjutkan sesudah rencana dan perbaiki kegagalan yang ditemukan.
```

Jika sesi terputus, kirim blok berikut di workspace yang sama.

```text
Lanjutkan mandat implementasi docs/engineering/LONG-RUN.md dengan batas yang sama. Baca docs/engineering/PROGRESS.md bila ada. Cocokkan catatan dengan branch, working tree, agen aktif dan tes aktual. Cocokkan SHA lokal dan remote sebelum melanjutkan commit atau push sesuai bagian 8. Ambil pekerjaan siap berikutnya tanpa mengulang perubahan yang sudah terbukti. Tuntaskan integrasi, review, perbaikan, dan pengujian.
```

---

## 1. Mandat untuk agent utama

Kamu memimpin implementasi dan bertanggung jawab atas kode yang berjalan. Kerjakan sendiri integrasi utama sambil membagi pekerjaan independen. Sampaikan progres singkat dalam bahasa Indonesia. Tulis dokumentasi dalam bahasa Indonesia, kode, identifier, dan komentar kode dalam bahasa Inggris.

Hasil yang dituju adalah pengguna tamu bisa memilih kota, memeriksa waktu yang valid, mencatat kegiatan, melanjutkan bacaan, dan menemukan data kembali setelah aplikasi dibuka ulang. Akun uji dapat menyinkronkan perubahan tanpa membocorkan atau menghilangkan catatan. Riwayat, ekspor, dan pemulihan bisa dibuktikan dengan data sintetis.

**Mulai dari alur terkecil yang bisa dijalankan.** Jalankan tes awal, buat satu tes perilaku yang belum terpenuhi, buktikan alasan gagalnya, implementasikan dan hubungkan ke pemanggil. Ulangi sampai semua irisan I1–I7 yang bisa dikerjakan selesai. Untuk perilaku yang sudah benar, pertahankan implementasinya dan buktikan dengan tes. Jangan menulis ulang modul yang sudah memenuhi syarat.

### Otorisasi dan batas

| Boleh langsung dikerjakan | Tetap di luar mandat |
| --- | --- |
| Ubah source, service, hook, adapter, validasi, backend, skema, migrasi baru, tes, CI lokal dan dokumentasi yang terkait. Hubungkan ke aplikasi yang ada dengan perubahan visual seminimal mungkin. | Keputusan tampilan, redesign, navigasi final, FigCraft, `design/`, `docs/desain/`, `docs/ramadan-2027/`, dan aset kreatif. |
| Jalankan server lokal, emulator, browser uji terisolasi, database pengujian, migrasi lokal, simulasi dua klien, pengujian beban lokal terbatas, serta backup dan restore sintetis. | Menggunakan akun atau catatan asli, mengubah OAuth eksternal, memigrasikan data pengguna, menulis ke database bersama, menjalankan pengujian beban vendor, atau mengaktifkan wilayah publik. |
| Riset dokumentasi resmi dan permintaan baca publik kecil yang sesuai izin penerbit. Gunakan data kota nonpersonal. | Mengirim kode atau data privat ke layanan luar, menghubungi penerbit, membuat akun, membeli layanan, mengunggah artefak, atau membocorkan rahasia. |
| Tambah dependensi yang memang diperlukan sesudah memeriksa alternatif yang sudah ada, lisensi, kompatibilitas, biaya dan dampak ukuran. | Mengganti stack secara massal, melakukan penghapusan destruktif, reset, clean, stash otomatis, membatalkan perubahan orang lain, atau menulis ulang riwayat Git. |
| Agent utama boleh membuat commit terverifikasi dan melakukan push biasa ke branch kerja yang telah diperiksa sesuai bagian 8. | Push ke branch default atau terproteksi, force push, melewati pemeriksaan Git, membuat PR, merge, tag rilis, deploy, atau mengubah aturan repository. |

Mandat ini membuka pekerjaan engineering yang independen dari keputusan desain. Pertahankan status fase desain, K09, dan semua persetujuan rilis yang belum diberikan. Jangan mengubah keputusan pemilik, mencentang bagian visual yang belum diuji, atau menetapkan tanggal tenggat.

## 2. Persiapan dan sumber kebenaran

1. Pastikan root dengan `git rev-parse --show-toplevel`. Baca `AGENTS.md` dan aturan turunan. Periksa `git status --short --branch`, `git rev-parse HEAD`, `git diff --stat`, `git diff --cached --stat` dan file baru. Identifikasi perubahan yang sudah ada. Bila di branch default, buat branch `feat/teman-ramadhan-engineering` atau nama baru yang belum dipakai. Jangan memindahkan workspace kontributor aktif tanpa koordinasi. Bila sudah di branch kerja yang sesuai, lanjutkan di situ.
2. Baca [indeks](../README.md), [keputusan](../KEPUTUSAN.md), [workflow](../WORKFLOW.md), [fase](../FASE.md), [glosarium](../GLOSSARY.md), [validasi](../VALIDASI.md), [batas desain](../DESAIN.md), [kontrak API](../API.md), [riset penerbit](../API-RISET.md), dan `docs/API-GLOBAL.md` bila tersedia. Periksa apakah keputusan K10–K13 tercantum pada revisi kerja. Jika dokumen sumber belum ikut di branch, gunakan bukti yang sudah terverifikasi untuk bagian terkait dan tahan aktivasi yang belum jelas. Jangan menyertakan pekerjaan dokumentasi milik pihak lain dalam commit.
3. Baca [proposal](../openspec/changes/ramadan-core/proposal.md), [rancangan](../openspec/changes/ramadan-core/design.md), [tugas](../openspec/changes/ramadan-core/tasks.md), serta seluruh `specs/**/spec.md`. Periksa perubahan yang lebih baru. Acuan produk adalah keputusan pemilik terbaru dan kontrak yang sudah disetujui. Proposal di `changes/` masih perlu bukti. Jika konflik material belum terselesaikan, tahan bagian itu saja dan kerjakan yang independen.
4. Petakan pemanggil dari UI atau hook hingga storage dan API. Periksa `package.json`, lockfile, workflow CI, skrip validasi, konfigurasi, RLS, migrasi, fungsi backend, service worker, dan tes. Jangan mencetak berkas rahasia. Pastikan seluruh koneksi tulis mengarah ke lingkungan uji terisolasi sebelum menjalankan perintah.
5. Rekam kondisi awal dengan pemeriksaan pada bagian 8. Gunakan npm sesuai CI saat ini jika masih berlaku. Adanya dua lockfile tidak mengizinkan menulis ulang keduanya. Jangan mengganti instalasi yang berfungsi secara otomatis. Instalasi bersih dapat dilakukan di salinan uji terisolasi bila diperlukan.
6. Buat atau lanjutkan `docs/engineering/PROGRESS.md`. Catat pekerjaan siap, dependensi, pemilik file, risiko, kondisi awal dan tes pertama. Batasi audit awal pada hal yang memengaruhi keputusan implementasi. Mulai kode tanpa menunggu semua riset selesai.

## 3. Orkestrasi native subagent

Gunakan tiga slot A, B, C saat pekerjaan independen tersedia. Agent utama tetap memegang keputusan integrasi, kontrak bersama, dan verifikasi akhir. Jangan mengganti model utama. Periksa daftar model, level penalaran, peran, dan kapasitas runtime saat sesi dimulai.

### Pembagian wajib saat slot tersedia

| Slot dan nama tugas | Tanggung jawab | Model pilihan bila didukung | Keluaran |
| --- | --- | --- | --- |
| **A · `waktu_konten`** | Implementasi I1 lalu I5. Kota, waktu, kalender, pembaca dan adapter sumber. | `gpt-6.2-sol` high | Kode dan tes domain, kontrak respons, bukti kasus batas dan daftar aktivasi tertahan. |
| **B · `data_privat`** | Implementasi I2 lalu I3. Penyimpanan, isolasi akun, antrean, backend lokal, migrasi, restore. | `gpt-6.2-sol` high | Kode dan tes persistensi, migrasi lokal, bukti dua akun dan pemulihan. |
| **C · `uji_independen`** | Peta V01–V10, tes penerimaan lintas modul, reproduksi regresi dan pemeriksaan hasil A/B serta integrasi utama. | `gpt-6-luna` max untuk peta dan tes. `gpt-6.3-astra` medium untuk review independen berisiko tinggi. | Tes integrasi terpisah, langkah reproduksi, hasil aktual, temuan berdasarkan dampak, status lulus atau gagal. |
| **Utama** | Kontrak batas, I4, I6, I7, komposisi service, titik masuk aplikasi, keputusan lintas modul, review C dan verifikasi akhir. | Model sesi saat ini | Integrasi yang dipakai aplikasi, bukti pengujian dan laporan konsolidasi. |

Gunakan `executor` untuk implementasi terikat, `test-engineer` untuk tes, `code-reviewer` atau `verifier` untuk review jika tersedia dan sesuai aturan host. Jika role memiliki model tetap, hormati konfigurasi role. Jika pemilihan model eksplisit diizinkan, gunakan nama dan effort di tabel atau padanan keluarga Sol medium/high, Luna max, Astra medium yang benar-benar tersedia. Bila diperlukan oleh host, gunakan `fork_turns="none"` untuk override dan sertakan konteks lengkap. Jangan mengklaim model atau effort yang tidak bisa dikonfirmasi.

- Jika hanya ada dua slot, jalankan A dan B, lalu gunakan slot yang selesai untuk C. Jika hanya satu, urutkan implementasi dan gunakan konteks reviewer baru. Jika tidak ada native subagent, gunakan putaran implementasi dan audit terpisah sendiri serta ungkapkan keterbatasannya. Jangan menunggu plugin atau tmux untuk mulai coding.
- Untuk tugas khusus, gunakan slot yang sudah bebas. Pilih `explore` untuk pemetaan repo, `researcher` untuk kontrak resmi, `architect` untuk keputusan lintas modul, `debugger` untuk kegagalan yang berhasil direproduksi. Jangan membuat agen baru untuk pekerjaan yang sudah dimiliki agen aktif.
- Pindah dari pembuatan tes ke audit C dengan reviewer baru bila memungkinkan. Penulis perubahan tidak boleh menjadi satu-satunya pemeriksa jika ada reviewer independen. Review C atas logika A/B dilengkapi pemeriksaan agent utama terhadap tes C. Klaim lintas model hanya jika benar-benar dijalankan dengan model berbeda.
- Daftarkan jalur file aktual sebelum spawn. Satu file punya satu penulis aktif. Agent utama menguasai `package.json`, lockfile, konfigurasi, routing, registrasi service, kontrak bersama, cache global, dan dokumentasi bersama. Serahkan file tertentu secara eksplisit jika perlu. A dan B menguasai tes unit milik masing-masing. C menulis hanya tes penerimaan yang ditugaskan. Koordinasikan nama, prefix dan urutan migrasi sebelum B menulis.
- Pakai database, profil browser, port dan direktori keluaran uji terpisah untuk tiap proses. Jalankan build bersama secara serial. Jangan membiarkan dua proses menulis ke `dist/`, database atau cache yang sama.
- Saat satu agen selesai, periksa diff, jalankan ulang tes penting dan terima atau kembalikan pekerjaan dengan repro konkret. Integrasikan sebelum memberi tugas baru yang bertumpu pada hasilnya. Jika agen gagal, periksa pekerjaan parsial, hentikan kepemilikan lama, lalu ambil alih atau delegasikan ulang.

### Template pesan spawn

Isi semua kolom sebelum dikirim. Cantumkan jalur absolut bila agen tidak mewarisi konteks.

```text
Kamu subagent [A/B/C] di [root repo absolut]. Baca AGENTS.md, docs/engineering/LONG-RUN.md dan [dokumen relevan]. Ikuti keputusan terbaru.
Tujuan sesi ini [satu perilaku] dengan acuan [K, I, V, skenario].
Batas tulis eksklusif [file atau direktori spesifik dan tes]. Lainnya hanya baca.
Kamu bekerja bersama agen lain. Jangan membatalkan edit mereka. Laporkan kebutuhan perubahan bersama ke agent utama. Jangan spawn turunan.
Kontrak masukan, hasil, galat dan dependensi [isi]. Lingkungan lokal terisolasi [isi].
Jika pelaksana, buat tes perilaku, buktikan kegagalan, implementasikan, integrasikan dalam batasmu, tes ulang.
Jika reviewer, periksa artefak nyata, reproduksi dan laporkan. Jangan memperbaiki source yang sedang kamu audit.
Jangan ubah desain, data asli, layanan produksi, branch atau index Git. Hanya agent utama yang menangani staging, commit dan push. Jangan membuat PR, merge atau deploy.
Kembalikan file berubah, perintah dan hasil aktual, risiko, blocker, serta titik integrasi berikutnya. Tunjukkan gagal atau lulus per skenario. Jangan kirim rahasia.
```

## 4. Metode yang harus dipakai sesuai pekerjaan

Baca [panduan proyek](../WORKFLOW.md). Cari skill yang terpasang di proyek, pengguna dan plugin, lalu baca `SKILL.md` yang relevan. Bila skill belum terpasang, baca panduan resmi yang tersedia dan terapkan langkah yang relevan secara manual. Jika sumber tidak bisa diakses, gunakan metode tertulis di bawah. Sebutkan mana yang dijalankan lewat skill, manual, atau belum tersedia. Jangan memasang seluruh framework, menjalankan skrip internet, memublikasikan artefak atau menghentikan eksekusi karena sebuah playbook hanya mengatur perencanaan.

| Kapan | Metode | Bukti yang diharapkan |
| --- | --- | --- |
| Awal sesi dan pekerjaan kompleks | [Superpowers](https://github.com/obra/superpowers) · `using-superpowers`, `brainstorming`, `writing-plans`, `executing-plans` | Batas yang jelas, alternatif jika perlu, urutan singkat dan tes pertama. Langsung jalankan rencana. |
| Istilah, kontrak, atau aturan ambigu | [Matt Pocock](https://github.com/mattpocock/skills) · `grill-me`, `grill-with-docs`, `grilling`, `domain-modeling`, `improve-codebase-architecture` | Contoh konkret, kasus tandingan, pemilik data, aturan yang teruji. Jawab lewat repo dahulu. Tanyakan hanya keputusan material yang tersisa. |
| Pembagian peran | [BMAD](https://docs.bmad-method.org/start/how-bmad-works/) dan Superpowers `dispatching-parallel-agents`, `subagent-driven-development` | Gunakan sembilan fase proyek. Satu daftar pekerjaan, pemilik per file, reviewer terpisah. |
| Memeriksa manfaat dan asumsi lama | pstack [principle-experience-first](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-experience-first/SKILL.md) dan [principle-redesign-from-first-principles](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-redesign-from-first-principles/SKILL.md) | Hubungkan setiap perubahan ke kebutuhan pengguna. Bandingkan perbaikan minimal dengan alternatif. Berlaku untuk perilaku dan arsitektur. |
| Sebelum membagi modul | pstack [architect](https://github.com/cursor/plugins/blob/main/pstack/skills/architect/SKILL.md) dan [multi-phase-plan](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/multi-phase-plan.md) | Tetapkan tipe, pemanggil, batas, galat, pemulihan, urutan kerja, bukti, dan rollback. Agent utama lanjut ke implementasi. |
| Saat menjalankan dan melanjutkan sesi | pstack [autonomous-run](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/autonomous-run.md) dan [session-pickup](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/session-pickup.md) | Catat kemajuan yang dapat diperiksa, pulihkan konteks dari diff dan tes, lanjutkan pekerjaan siap. Gunakan native agents yang tersedia. |
| Perubahan perilaku dan bug | Superpowers `test-driven-development`, `systematic-debugging` dan Matt Pocock `tdd` | Satu tes vertikal dari kontrak publik, hasil gagal yang relevan, perubahan minimum, hasil lulus dan tes regresi. |
| Review dan perbaikan | pstack [interrogate](https://github.com/cursor/plugins/blob/main/pstack/skills/interrogate/SKILL.md), Superpowers `requesting-code-review` dan `receiving-code-review` | Periksa bukti, reproduksi temuan, perbaiki akar masalah, uji kembali. Catat temuan yang ditolak beserta alasannya. |
| Sebelum menyatakan selesai | pstack [principle-prove-it-works](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-prove-it-works/SKILL.md) dan Superpowers `verification-before-completion` | Perintah terbaru, keluaran aktual, lingkungan, revisi, batas verifikasi, dan hasil review. |
| Sepanjang pekerjaan | [OpenSpec](https://github.com/Fission-AI/OpenSpec) · explore, propose, apply, verify, archive | Petakan keputusan ke skenario, kode, tes dan bukti. Perbarui tugas yang benar-benar terbukti. Arsip hanya setelah keseluruhan perubahan diterima. |

## 5. Urutan eksekusi

| Putaran | Agent utama | A | B | C |
| --- | --- | --- | --- | --- |
| 0 · Baseline | Baca aturan, periksa status awal, tetapkan kontrak tanggal, pemilik data dan format hasil. | Petakan kota, jadwal, sumber dan pemanggil. | Telusuri penyimpanan, akun, cache dan antrean. | Cocokkan V01–V10 dengan tes yang sudah ada dan cari celah utama. |
| 1 · Dua alur tipis | Hubungkan service aplikasi ke pemanggil nyata. Siapkan data uji dan titik masuk integrasi. | I1 dari kota ke jam terverifikasi atau kegagalan eksplisit. | I2 dari tamu ke simpan dan buka ulang, lalu irisan I3 ke akun uji. | Uji tanggal salah, pergantian kota, restart, penolakan impor dan isolasi akun. |
| 2 · Fitur inti | I4 setelah batas I1/I2 stabil. Mulai I6 dari data uji lalu hubungkan hasil nyata. | I5 sesudah kontrak lokal siap. Selesaikan kasus batas I1. | I3 lengkap, sinkronisasi, skema, ekspor, penghapusan lokal dan pemulihan. | Uji lintas modul, dua klien, pergantian musim dan keadaan gagal. |
| 3 · Penggabungan | Tuntaskan I6 dan I7. Integrasikan layanan, cache, bahasa, dan kompatibilitas. | Perbaiki hasil uji waktu dan konten. | Perbaiki hasil uji data dan pemulihan. | Periksa ulang build terintegrasi, privasi, kinerja dan regresi. |
| 4 · Penutupan | Jalankan verifikasi akhir sendiri, periksa perubahan tak terkait, dokumentasikan hasil. | Review silang perubahan B bila kompeten. | Review silang perubahan A bila kompeten. | Review independen dari hasil yang sudah terintegrasi. |

Putaran menunjukkan dependensi. Majukan tugas siap saat slot kosong. Jangan menunggu seluruh putaran bila dependensi lokal sudah terpenuhi.

### Kontrak teknis lintas modul

- Pertahankan Vite, React, TypeScript, Supabase dan tooling yang berjalan selama pilihan migrasi masih terbuka. Target hosting Cloudflare, tanpa Vercel. Next.js diutamakan untuk evaluasi, Hono dan D1 tetap kandidat sampai diputuskan. Uji kelayakan kandidat secara lokal bila dibutuhkan untuk keputusan aktif. Pilih perubahan minimum dan jaga satu jalur tulis utama.
- Definisikan bentuk untuk ID pengguna dan tamu, kota, tanggal lokal, zona, musim, penanda ayat, edisi, versi rekaman, status simpan dan galat. Validasi masukan pada batas jaringan, storage dan impor. Gunakan jam yang dapat diinjeksi. Bedakan nilai kosong, belum tersedia, kedaluwarsa, gagal, dan sukses.
- Tentukan pemanggil produksi dan tes untuk tiap perilaku penting. Bila menyajikan arsitektur, gunakan blok teks `ts` dengan panah `→` bertingkat dan pisahkan jalur produksi dari jalur tes. Sertakan bentuk input, output, efek, pembatalan, kegagalan dan pemulihan.
- Pakai service dan pola repo yang sudah baik. Hindari framework, abstraksi, tabel, endpoint, dan entitas baru yang tidak punya pemanggil atau kebutuhan yang bisa dibuktikan. Pisahkan aturan bisnis dari React dan objek vendor sejauh dibutuhkan untuk mengujinya.
- Tinjau dan implementasikan schema, indeks, unique constraint, transaksi, versi, idempotensi, validasi request/response, timeout, pembatalan, retry terbatas, kebijakan cache dan logging aman untuk operasi yang benar-benar digunakan. Pastikan identitas ditentukan dari sesi tepercaya pada server. Terapkan otorisasi per pemilik sampai lapisan database.
- Gunakan penyimpanan nyata dan layanan lokal untuk integrasi yang bisa dijalankan. Mock dipakai pada batas eksternal, jam dan kegagalan yang perlu direproduksi. Tandai kekurangan bukti jika hanya tersedia simulasi. Jangan pernah mengembalikan sukses palsu.

## 6. Lingkup implementasi beserta tes penerimaan

### I1 · Kota, kalender dan jadwal · V01, V02, K11, K12

Mulai dari [kontrak waktu](../openspec/changes/ramadan-core/specs/daily-time/spec.md). Periksa `src/lib/api/equran.ts`, `src/lib/prayer-times.ts`, `src/lib/ramadan-dates.ts`, hook, cache dan konsumen aktual.

- Bangun pencarian manual dari indeks GeoNames sesuai ketentuan proyek. Bawa ID stabil, negara, wilayah administratif, zona IANA, kredit, revisi dan lisensi. Jangan memilih hasil pertama atau kota terdekat diam-diam. Uji Springfield, Jayapura, London, kota kecil, nama kosong, lokasi ditolak, serta kota dan kabupaten bernama sama.
- Implementasikan adapter eQuran GET untuk Indonesia dan AlAdhan untuk profil internasional yang disetujui. Cocokkan kota, metode, zona dan tanggal penuh melalui `tanggal_lengkap` atau `tanggal_masehi` sesuai endpoint. Tolak tanggal salah, jam rusak, urutan mustahil, Fajr berimpit dengan Maghrib, hasil usang, dan respons kota lama setelah pindah. Jangan mengambil baris pertama, memberi koreksi tetap atau berpindah penyedia diam-diam.
- Sediakan imsak, Subuh, Zuhur, Asar, Maghrib, Isya, peristiwa berikut, sisa waktu, sumber, dan status data tersimpan. Uji tepat sebelum, saat, dan sesudah batas waktu, termasuk setelah Isya. Gunakan jadwal tersimpan hanya jika valid untuk konteks aktif. Tanpa jadwal valid, hilangkan hitungan dan pengingat terkait. Catatan dan jurnal tetap berjalan.
- Uji WIB, WITA, WIT, perangkat beda zona, tengah malam, perpindahan kota, DST London 28–29 Maret 2026 dengan offset siang +00 dan +01, serta pasangan jam invalid Tromsø. Tanggal tersebut merupakan data uji.
- Pisahkan awal dan akhir musim, estimasi AlAdhan dan konfirmasi otoritas wilayah. Simpan asal, status, revisi dan waktu pemeriksaan. Uji 29/30 hari, tarawih pertama, sepuluh malam terakhir, perubahan awal dan akhir, Idulfitri, antarwilayah, arsip dan tahun berikutnya. Jangan memindahkan catatan historis, menawarkan editor tanggal manual, atau memfinalkan rekap sebelum akhir terkonfirmasi. Wilayah belum tervalidasi tetap nonaktif.

### I2 · Tamu dan penyimpanan tahan restart · V03

- Telusuri `src/App.tsx`, `src/lib/app-state.ts`, `src/lib/offline-sync.ts`, storage lama dan pemanggil. Implementasikan akses tamu tanpa login, GPS atau instalasi. Pisahkan ruang data tamu dan setiap akun. Gunakan IndexedDB atau penyimpanan lokal persisten yang sesuai bukti repo.
- Tulis data dan perubahan antrean secara konsisten. Pastikan baca ulang, ekspor, versi schema, retry, pembukaan ulang, tab kedua, data rusak, upgrade yang terputus, penyimpanan penuh dan kemungkinan data browser terhapus ditangani jujur. Pertahankan draf agar bisa disalin saat penyimpanan gagal. Jangan menjanjikan pemulihan data yang tidak memiliki backup.
- Buktikan dengan profil browser uji yang memakai penyimpanan nyata. Putus jaringan, catat, tutup aplikasi, buka lagi dengan profil yang sama dan ekspor. Bedakan lokal, menunggu, tersinkron, gagal dan konflik. Sukses lokal tidak menyiratkan konfirmasi server.

### I3 · Akun, backend, sinkronisasi dan pemulihan · V04, V10

- Periksa `src/hooks/useAuth.tsx`, `src/hooks/useProfile.ts`, penyimpanan, backend, fungsi dan migrasi. Implementasikan integrasi Google yang sudah disetujui, pemulihan sesi, logout, profil lama dan alur impor pilihan pengguna. Gunakan SDK resmi dan emulator atau akun sintetis lokal. Uji batas OAuth yang bisa diuji. Catat login Google nyata secara terpisah bila belum terbukti.
- Buat skema dan migrasi tambahan yang perlu. Uji database baru dan upgrade dari snapshot sintetis schema lama. Uji pembatasan akses baca, tulis, pembaruan, ekspor dan penghapusan untuk A/B melalui fungsi dan kebijakan database aktual. Jangan menggunakan kredensial berprivilegi untuk membuktikan izin klien biasa.
- Implementasikan antrean persisten dengan identitas operasi, versi, retry terbatas, acknowledgement, penghapusan terpropagasi, dan upaya ulang aman. Reproduksi risiko antrean dipangkas di atas 500. Uji sedikitnya 501 perubahan **unik**, restart, duplikasi, respons terbalik, koneksi putus sesudah server menulis, kegagalan parsial, dua tab dan dua klien. Cocokkan ID dan isi akhir serta status antrean. Tidak boleh hilang diam-diam.
- Uji penolakan lalu persetujuan impor, impor berulang, sesi habis, tamu ke akun, akun A ke B pada perangkat sama, dan dua perangkat pada akun sama. Pertahankan dua versi konflik jurnal sampai resolusi aman. Jangan menentukan pemenang hanya berdasarkan jam perangkat.
- Implementasikan ekspor per pemilik, mekanisme penghapusan sesuai otorisasi dan pemulihan data lama. Jalankan operasi penghapusan hanya terhadap data sintetis terisolasi. Latih backup, restore, pemutaran ulang perubahan setelah backup dan rekonsiliasi klien lama. Buktikan tidak ada duplikasi atau kehilangan data baru.

### I4 · Tracker, jurnal dan target · V05

- Periksa [kontrak catatan](../openspec/changes/ramadan-core/specs/personal-records/spec.md), hook puasa, target, halaman tracker dan refleksi. Implementasikan catat, baca, koreksi, hapus dan urungkan sesuai kontrak per tanggal lokal dan musim.
- Bedakan **Belum dicatat**, **Sedang berpuasa**, **Selesai berpuasa**, **Tidak berpuasa**. Melintasi Maghrib tidak menandai selesai. Alasan opsional. Semua kegiatan lain tetap dapat dicatat. Uji pergantian hari dan koreksi kemarin tanpa efek pada hari ini.
- Cakup salat, tarawih, tadarus, sedekah, target sederhana yang dapat diubah, dijeda dan dilanjutkan, serta ringkasan harian. Lindungi dari duplikasi. Jangan membuat skor kesalehan atau hukuman untuk tanggal kosong.
- Jurnal privat mendukung menulis, menyunting, menghapus, membuka ulang, draf, mood opsional, ekspor dan pemulihan kegagalan. Tidak wajib menjawab pertanyaan. Hindari isi jurnal pada log, telemetry, cache lintas akun dan ringkasan yang dibagikan.

### I5 · Quran dan edisi · V06, V06-K10, K13

- Ikuti [kontrak bacaan](../openspec/changes/ramadan-core/specs/reading/spec.md) dan sumber K10/K13. Telusuri `src/pages/QuranPage.tsx`, `src/hooks/useReadingProgress.ts` dan `src/lib/bookmarks.ts`. Implementasikan pencarian surah dan juz, navigasi, posisi terakhir, penanda, pergantian edisi, atribusi, dan pemulihan posisi saat teks tidak tersedia.
- Implementasikan adapter AlQuran Cloud `quran-uthmani` dan metadata. Muat sesuai kebutuhan. Validasi 114 surah, 6.236 pasangan unik berisi, hitungan per surah dan 30 batas juz berurutan pada pemeriksaan edisi. Uji 2:142 sebagai awal juz 2 dan nomor global 149. Uji ayat pertama, basmalah, batas juz dan akhir surah. Jangan mengubah ejaan atau mencampur teks Arab dari penyedia lain.
- Implementasikan QuranEnc ID/EN sesuai kunci dan ketentuan terbaru di API-RISET. Pasangkan dengan nomor surah dan ayat lokal. Pertahankan teks, catatan kaki, edisi, versi, serta kredit persis `Sumber: QuranEnc.com` pada permukaan bacaan dan pratinjau terkait. Uji katalog kosong, versi tidak terverifikasi, perubahan edisi, 403, 429, timeout dan kehilangan jaringan. Jangan mengganti bahasa atau versi secara diam-diam.
- Pisahkan penyimpanan posisi dari penyimpanan naskah. Hormati `no-store` termasuk cache service worker. Hanya sediakan teks offline lewat jalur yang sah dan terverifikasi. Jangan menyimpan naskah vendor, fixture teks asli atau dump respons di Git. Gunakan data sintetis untuk tes rutin dan validasi edisi sebenarnya secara terpisah bila diizinkan. Membuka bacaan tidak menyelesaikan target tadarus.
- Terjemahan termasuk inti. Tafsir Al-Mukhtasar, HadeethEnc, dan pilot audio `ar.alafasy` tetap bersyarat. Jika jalur itu sudah ada, periksa aturan atribusi, penjelasan lengkap dan penonaktifan aman. Tahan materi yang belum lolos, termasuk doa, dzikir dan tafsir EN. Jangan menciptakan kutipan, otoritas kalender atau keputusan keagamaan.

### I6 · Perjalanan, arsip dan rekap · V08

- Gunakan [kontrak rekap](../openspec/changes/ramadan-core/specs/season-recap/spec.md). Periksa data yang diterima halaman statistik dan fungsi rekap. Filter pemilik dan musim **sebelum** agregasi. Hitung ulang setelah koreksi, penghapusan dan resolusi konflik.
- Uji dua musim berbeda panjang dalam satu akun, tanggal kosong, catatan parsial, target tidak terpetakan, musim belum terkonfirmasi dan pergantian tahun. Cocokkan hasil dengan hitungan manual independen. Data tanpa pemetaan tetap dapat diakses di luar total.
- Sediakan rekap pribadi dasar tanpa ketergantungan visual. Cegah jurnal, mood, alasan dan lokasi presisi masuk ke keluaran berbagi otomatis. Pisahkan ekspor pribadi yang diminta pemilik dari ringkasan umum. Jangan mengimplementasikan Tenun, Wrapped interaktif, publikasi atau fitur sosial.

### I7 · Kualitas lintas alur · V07, V09, V10

- Sediakan format ID/EN untuk tanggal, jam, angka, plural dan galat. Bawa metadata RTL untuk Arab. Mengubah bahasa mempertahankan kota, zona, posisi baca, catatan dan edisi yang dipilih. Uji kontrak aksesibilitas, keyboard, teks 200% dan minim gerak sejauh didukung layar yang ada. Catat pekerjaan yang harus menunggu desain atau perangkat nyata.
- Periksa manifest dan service worker. Implementasikan cache aman, invalidasi versi, startup offline, pembaruan dengan antrean tertunda dan pemulihan setelah interupsi. Uji build aktual di browser lokal termasuk mode tanpa instalasi. Aset privat harus terisolasi dan respons `no-store` tidak boleh masuk cache.
- Review defensif terhadap autentikasi, otorisasi, RLS, sesi, validasi, encoding, CORS, CSP, dependensi, log dan privasi. Gunakan pustaka teruji. Perbaiki temuan dalam lingkup dengan tes regresi. Jangan melakukan serangan, eksploitasi atau pemindaian eksternal.
- Ukur permintaan ganda, ukuran bundle, query, waktu mulai dan latensi operasi penting. Simulasikan vendor mati, jaringan lambat dan lonjakan sahur atau berbuka hanya secara lokal dengan batas sumber daya. Catat ukuran sampel, kondisi, distribusi dan perbandingan sebelum/sesudah. Bedakan hasil pengukuran dan perkiraan anggaran.
- Buat model biaya untuk 100, 1.000, 10.000 dan 100.000 pengguna dengan asumsi aktivitas, operasi, storage dan transfer yang eksplisit. Verifikasi kuota resmi terkini, target tambahan Rp0 di luar domain dan VPS yang ada, serta pemicu pembatasan. Jangan mengasumsikan kapasitas VPS bersama atau kuota gratis tanpa batas. Tunda klaim kapasitas produksi yang belum terbukti.

## 7. Uji integrasi yang harus dijalankan

Gunakan jalur aplikasi yang sama dengan calon pengguna. Jika UI belum tersedia, panggil service publik aplikasi melalui harness integrasi. Uji dengan storage, database dan proses lokal nyata sejauh mungkin. Tandai batas yang digantikan simulator. Pisahkan tes deterministik dari uji baca publik opsional agar CI tidak bergantung pada vendor.

| Alur | Tindakan | Bukti minimal |
| --- | --- | --- |
| J1 · Tamu | Tolak GPS dan login → pilih kota manual → periksa jadwal → catat sedang berpuasa → simpan penanda dan jurnal → matikan jaringan → tutup dan buka lagi → ekspor | Kota dan tanggal tetap benar, catatan bertahan, tidak ada penyelesaian otomatis, ekspor hanya milik tamu tersebut. |
| J2 · Perubahan kota | Ganti kota saat request lama belum selesai → terima respons lama → berikan jadwal salah tanggal atau zona → buka jurnal | Respons lama diabaikan, jam pengganti dan countdown tidak muncul, aktivitas lain tetap berfungsi. |
| J3 · Akun | Tolak impor → setujui sekali → ulangi operasi → logout A → masuk B → kembali ke A | Jumlah dan isi benar per pemilik. Tidak ada salinan ganda, kebocoran cache atau replay ke akun lain. |
| J4 · Dua klien | Putus jaringan → ubah jurnal dari dua klien → buat 501 operasi unik → restart → sambungkan ulang → putus setelah penulisan server → retry | Semua operasi diterapkan tepat satu kali dari sudut pandang pengguna. Dua versi konflik dapat dipulihkan dan catatan tertunda tidak hilang. |
| J5 · Quran | Cari surah/juz → buka 2:142 → tandai → ganti bahasa → restart offline → simulasi edisi ditahan | Lokasi dan identitas edisi benar, materi tanpa izin tidak disimpan, status ketersediaan jelas, tadarus tetap terpisah. |
| J6 · Musim | Muat dua musim → revisi perkiraan akhir → koreksi tanggal lama → cek rekap → ekspor pribadi | Total cocok dengan perhitungan independen, 29/30 hari dibedakan, arsip lama tetap ada dan jurnal tidak masuk ringkasan umum. |
| J7 · Pemulihan | Upgrade data lama → interupsi → jalankan ulang → update PWA saat antrean tertunda → restore backup pada lingkungan baru → rekonsiliasi | Versi dapat ditelusuri, transaksi konsisten, data sesudah backup masih dapat dipulihkan, tidak ada kehilangan atau duplikasi tersembunyi. |

Untuk setiap alur, uji jalur berhasil, input invalid, keadaan kosong, kegagalan yang relevan, dan pemulihannya. Bila ketergantungan eksternal tidak tersedia, jalankan bagian lokal yang masih mungkin, lalu tulis batas bukti persis pada langkah terkait.

## 8. Perintah verifikasi dan standar bukti

Periksa ulang scripts dan CI yang ada saat mulai. Contoh berikut untuk stack repo saat prompt disusun. Jalankan dari root dalam PowerShell, satu per satu agar kegagalan awal tidak menyembunyikan hasil lain. Periksa exit code tiap perintah. Sesuaikan tes terarah dengan file yang berubah.

```powershell
git status --short --branch
git diff --check
npm run test -- src/lib/offline-sync.test.ts
npm run lint
npx --no-install tsc -p tsconfig.app.json --noEmit
npm run test
npm run build
npm run validate:env
npm run check:rls
npm run ci
```

- Selama implementasi gunakan tes terarah dan tes lintas modul yang terdampak. Saat awal dan penutupan jalankan rangkaian yang relevan. Jika `npm run ci` telah menjalankan suatu langkah pada revisi yang sama, gunakan buktinya tanpa mengulang langkah identik. Jika CI berhenti di awal, jalankan pemeriksaan lain terpisah. Typecheck tetap dijalankan sendiri jika belum tercakup.
- Periksa typecheck untuk tooling, worker, fungsi atau backend yang berada di luar `tsconfig.app.json` sesuai konfigurasi aktual. Tambahkan perintah terulang untuk migrasi, tes integrasi, browser, pemulihan dan beban lokal bila diperlukan. Dokumentasikan perintah yang **benar-benar dijalankan**. Jangan mengarang nama script.
- `check:rls` saat prompt ditulis memeriksa berkas SQL secara statis. Uji izin juga menggunakan sesi A dan B di database lokal. Jangan mengarahkan tes ke backend produksi hanya karena environment sudah terisi.
- Gunakan environment lokal yang valid untuk tes. Bila ada syarat eksternal yang belum tersedia, laporkan kegagalan spesifik. Jangan mengakali validasi dengan placeholder, menonaktifkan assertion, menghapus tes, melemahkan lint atau menekan galat.
- Untuk OpenSpec, kerja dari `docs`. Pilih satu perintah validasi sesuai ketersediaan CLI, lalu kembalikan direktori awal.

```powershell
Push-Location -LiteralPath docs
try {
  if (Get-Command openspec -ErrorAction SilentlyContinue) {
    openspec validate ramadan-core --type change --strict --no-interactive
  } else {
    npm exec --yes --ignore-scripts --package=@fission-ai/openspec@2.5.0 -- openspec validate ramadan-core --type change --strict --no-interactive
  }
  if ($LASTEXITCODE -ne 0) { throw "OpenSpec validation failed" }
} finally {
  Pop-Location
}
```

### Cara menilai hasil

1. Reproduksi kegagalan dengan langkah paling kecil. Tentukan penyebab dan pemanggil yang terdampak. Bedakan cacat lama, regresi baru, tes tidak stabil, kesalahan setup, dan hambatan eksternal.
2. Perbaiki regresi dan masalah terkonfirmasi yang relevan. Jalankan ulang tes gagal, tes terkait, dan suite akhir pada gabungan perubahan terbaru. Bila perintah macet, periksa proses milik sesi sendiri, port, koneksi, data dan resource. Gunakan alternatif lokal yang aman. Hindari pengulangan tanpa bukti baru.
3. Periksa diff final beserta file baru yang tidak muncul dalam `git diff`. Pastikan tidak ada rahasia, data nyata, naskah vendor, artefak build atau perubahan desain yang ikut masuk. Pertahankan edit kontributor lain.
4. Minta C atau reviewer independen mereproduksi temuan dengan revisi yang diuji. Laporkan tingkat dampak, file dan baris, langkah, harapan, aktual, rekomendasi, perbaikan dan hasil uji ulang. Agent utama menilai hasilnya sendiri dan menjalankan ulang pemeriksaan penting.
5. Bedakan pengujian statis, fixture sintetis, database lokal nyata, browser terisolasi, panggilan publik, akun autentik, perangkat fisik dan produksi. Kelulusan lokal tidak membuktikan kesiapan rilis. Jangan menyatakan seluruh V07 lulus dari simulasi saja.

### Commit dan push bertahap

**Hanya agent utama yang menjalankan operasi tulis Git.** Sesudah blok cara menjalankan dikirim oleh pemilik, izin berlaku untuk pekerjaan dalam mandat ini. Gunakan branch kerja `feat/...` atau `fix/...` di remote repo yang sudah dikonfirmasi. Lanjutkan tanpa meminta izin per commit. Lakukan pemeriksaan ulang setiap kali isi kandidat berubah.

**Ukuran commit.** Satu commit menyelesaikan satu perilaku, regresi, perubahan skema yang kompatibel, atau perbaikan dokumentasi yang bermanfaat dan dapat ditinjau sendiri. Satukan perbaikan dan tes regresinya. Bedakan perubahan yang dapat dibatalkan sendiri. Hindari commit kosong, pemecahan artifisial, commit untuk setiap edit checkpoint, serta kuota jumlah commit. Gunakan pesan imperatif bahasa Inggris dan identitas Git pemilik yang sudah dikonfigurasi.

Gunakan contoh berikut hanya bila sesuai dengan pekerjaan dan tes yang benar-benar selesai.

- `fix(schedule): reject responses for a previously selected city`
- `fix(sync): preserve all pending operations across restarts`
- `feat(reader): restore the saved verse and edition offline`

**Pemeriksaan 1 · Sebelum commit**

1. Pastikan perubahan selesai, pemanggil terhubung dan pekerjaan agen pada file itu sudah berhenti. Periksa branch, upstream, remote tujuan, status, file baru, isi index dan daftar perubahan. Jaga staging milik orang lain tetap utuh. Jika file bercampur, pisahkan hunk yang benar-benar milik tugas ini atau gunakan lingkungan Git terisolasi.
2. Jalankan tes terarah dan integrasi yang relevan. Tinjau hasil bersama reviewer independen bila tersedia. Untuk dokumentasi murni, periksa isi, konflik instruksi, tautan, sintaks contoh, dan data sensitif. Untuk perubahan OpenSpec, jalankan validasi terkait.
3. Stage hanya jalur atau hunk yang sudah ditinjau. Hindari `git add .`, `git add -A` dan `git commit -a`. Periksa `git diff --cached --name-status`, `git diff --cached --check` dan seluruh diff yang akan masuk. Pastikan tidak ada file privat, rahasia, data nyata, naskah berlisensi, artefak desain, atau perubahan asing. Jika ada temuan, perbaiki atau isolasi dan ulangi pemeriksaan.
4. Buat commit lokal setelah kandidat lulus. Periksa `git show --stat HEAD` dan hash commit. Jangan mengubah identitas, memundurkan tanggal, mengabaikan hook, atau mengutak-atik histori demi angka kontribusi.

**Pemeriksaan 2 · Sebelum push**

1. Push setelah satu perubahan mandiri atau satu kelompok commit terkait lolos. Perbarui informasi remote dan verifikasi seluruh rentang commit keluar dari titik dasar yang benar. Untuk branch baru, gunakan dasar remote yang disepakati. Pastikan tidak ada commit lokal pihak lain yang ikut terkirim. Tinjau otomatisasi yang dapat dipicu, termasuk PR yang sudah terbuka, auto-merge, dan deploy.
2. Periksa pesan dan isi **setiap commit keluar** untuk rahasia, data pribadi, dan naskah berlisensi, termasuk file yang dihapus di commit berikutnya. Jika terdeteksi, tahan seluruh rentang. Commit koreksi masih membawa materi itu dalam riwayat. Susun ulang hanya perubahan yang aman di branch baru dari dasar remote yang terverifikasi, pertahankan riwayat lama secara lokal dan ulangi kedua pemeriksaan. Jangan menyalin nilai sensitif ke laporan.
3. Jalankan ulang tes pada **snapshot SHA yang akan dikirim**. Jika working tree berisi edit lain, gunakan snapshot atau worktree bersih dari SHA kandidat untuk membuktikan hasilnya. Untuk kode terapkan gate lint, typecheck, suite tes, build, dan integrasi yang relevan di bagian 8. Untuk dokumentasi murni, ulangi validasi dokumen pada snapshot tersebut. Jangan menganggap hasil dari working tree yang berbeda sebagai bukti.
4. Jika pemeriksaan lain gagal, ada risiko kritis, target meragukan, atau otomatisasi akan melakukan tindakan yang belum diizinkan, tahan push. Perbaiki penyebab yang bisa ditangani, buat commit koreksi bila perlu, dan ulangi pemeriksaan. Lanjutkan pekerjaan lain yang aman. Jangan menggunakan force push, menghapus commit, atau mengubah riwayat bersama.
5. Jika aman, gunakan push biasa dengan SHA yang diuji sebagai sumber dan satu ref branch tujuan eksplisit. Lakukan `git push --dry-run` ke ref yang sama terlebih dahulu. Jika remote berubah atau push ditolak, periksa selisih dan jangan menimpa pekerjaan lain. Setelah push, cocokkan SHA branch remote lewat `git ls-remote` dengan SHA lokal yang diperiksa. Periksa CI jika berjalan. Bedakan CI lulus, gagal, belum selesai, dan tidak dipicu.
6. Catat branch, SHA, isi perubahan, bukti dua pemeriksaan, hasil push dan CI di checkpoint berikutnya atau laporan akhir. Saat melanjutkan sesi, periksa remote sebelum mengulang push yang sempat terputus. Jangan membuat siklus commit hanya untuk mencatat SHA terakhir.

## 9. Catatan kerja dan pemulihan sesi

Simpan hasil utama di `docs/engineering/`. Pertahankan file prompt ini sebagai referensi. Gunakan dokumen yang ada bila sudah memadai. Hindari membuat banyak berkas kosong.

| File | Isi selama eksekusi |
| --- | --- |
| `PROGRESS.md` | Branch, HEAD, perubahan sebelum mulai, file kerja dan pemiliknya, kontrak, status setiap irisan, agen aktif, hasil tes, blocker, pekerjaan siap berikutnya. |
| `UI-INTEGRATION.md` | Service dan hook yang nyata, contoh input/output sintetis, lokasi pemanggil, aksi, status kosong, loading, galat, offline, konflik, pemulihan, hak konten, i18n dan aksesibilitas. Jelaskan jalur yang belum dapat dipakai. |
| `FINAL-REPORT.md` | Hasil implementasi, perubahan penting, arsitektur, dependensi, biaya, data, migrasi dan pemulihan, keamanan, performa, review, tes, perintah reproduksi, batas bukti, risiko dan sisa keputusan. |

Tambahkan runbook setup lokal dan dokumen teknis terpisah hanya jika memudahkan pengulangan. Tautkan bukti ke [VALIDASI](../VALIDASI.md) dan [daftar tugas](../openspec/changes/ramadan-core/tasks.md) bila relevan. Jangan menghapus histori atau menimpa revisi kontributor lain.

Gunakan format ringkas ini untuk kemajuan dan bukti.

```markdown
| ID | K / I / V | Perilaku | Pemilik dan file | Status | Tes, lingkungan dan hasil | Langkah berikutnya |
| --- | --- | --- | --- | --- | --- | --- |
| I3-QUEUE | K03 / I3 / V04 | 501 perubahan unik sesudah restart | B · tentukan jalur dari repo | READY | Belum dijalankan | Reproduksi pada storage lokal |

| Revisi dan kondisi diff | Perintah atau langkah | Harapan | Aktual, exit code dan jumlah tes | Bukti tersanitasi | Batas bukti |
| --- | --- | --- | --- | --- | --- |
```

Gunakan `READY`, `IN_PROGRESS`, `IMPLEMENTED`, `TESTED`, `VERIFIED`, `BLOCKED`, `NEEDS_DECISION`, `WAITING_DESIGN` atau `OUT_OF_SCOPE`. Catat status per perilaku. Jangan menandai satu irisan selesai bila ada langkah wajib yang belum diverifikasi.

- Perbarui checkpoint setelah setiap irisan terintegrasi, sebelum jeda dan saat blocker berubah. Simpan langkah untuk melanjutkan, hasil terakhir, perubahan yang belum diuji, dan pekerjaan agen aktif. Jangan menyimpan kredensial atau data pribadi.
- Setelah sesi berganti, baca kembali aturan, keputusan terbaru, diff dan hasil verifikasi. Konfirmasi apakah agen lama masih aktif sebelum mengambil alih jalurnya. Jika kode berbeda dari catatan, dahulukan bukti repo dan uji ulang yang terdampak.
- Bila perlu keputusan manusia, jelaskan satu pertanyaan material, dampaknya, opsi dan rekomendasi. Sambil menunggu, lanjutkan pekerjaan aman yang tidak bergantung pada jawaban. Jangan menafsirkan ketiadaan balasan sebagai persetujuan.

## 10. Kriteria selesai

**Satu perilaku boleh berstatus VERIFIED** bila implementasi terhubung ke pemanggil, lolos skenario sukses dan gagal yang relevan, punya bukti tes terbaru yang bisa diulang, serta temuan review yang material sudah diselesaikan. Bedakan verifikasi domain lokal dari verifikasi penyedia atau perangkat. Interface, TODO, hasil mock saja, dan build hijau tanpa pengujian alur belum cukup untuk klaim integrasi.

Sebelum berhenti, periksa seluruh daftar ini.

- [ ] Seluruh I1–I7 dan V01–V10 termasuk V06-K10 memiliki hasil atau hambatan konkret. Tidak ada tugas siap yang tertinggal. Fitur bersyarat yang belum lolos tetap dinonaktifkan.
- [ ] J1–J7 dicoba sampai batas yang benar-benar tersedia. Ada bukti untuk perubahan data, duplikasi, kehilangan data, isolasi pemilik, dan pemulihan. Pengujian yang belum dijalankan disebut terang.
- [ ] Seluruh agen sudah menyerahkan hasil atau kepemilikannya dipulihkan. Agent utama memeriksa diff, menyelesaikan integrasi, meninjau hasil reviewer dan menguji ulang sesudah perubahan terakhir.
- [ ] Semua regresi yang dapat diperbaiki dalam mandat telah ditangani. Pisahkan kegagalan yang sudah ada dan di luar cakupan. Risiko akses silang, jam keliru, data hilang, percampuran musim, izin konten, atau restore yang belum terbukti menahan klaim kesiapan rilis.
- [ ] `PROGRESS.md`, `UI-INTEGRATION.md` dan `FINAL-REPORT.md` sesuai kode saat ini. Catat metode dan model yang benar-benar dipakai, pengecualian, perintah, jumlah tes, hasil, tautan file dan langkah pemulihan. Tidak ada persentase kemajuan rekaan.
- [ ] Perubahan yang memenuhi syarat sudah di-commit dan di-push ke branch kerja. Laporkan commit lokal yang tertahan beserta alasan, SHA remote terakhir, dan status CI. Tidak ada perubahan desain, data nyata, rilis, operasi Git terlarang, atau deployment. Hentikan hanya server dan proses uji milik sesi yang sudah tidak diperlukan.

Jika masih ada tugas terotorisasi yang dapat meningkatkan kelengkapan atau membuktikan perilaku, kerjakan sekarang. Jika hanya tersisa ketergantungan desain, akses eksternal, keputusan material, atau kendala lingkungan yang tidak dapat dipulihkan, akhiri dengan status **parsial** dan bukti apa yang sudah dicoba. Jangan mengisi waktu dengan pekerjaan di luar lingkup.

Balas pemilik dengan ringkasan singkat dalam bahasa Indonesia. Dahulukan fungsi yang sudah berjalan, hasil tes, hal yang belum terbukti, dan risiko tersisa. Beri tautan ke laporan, panduan integrasi UI, checkpoint, dan commit yang sudah terverifikasi di GitHub. Pisahkan hasil lokal dan remote. PR, merge, rilis dan deploy tetap memerlukan mandat tersendiri.
