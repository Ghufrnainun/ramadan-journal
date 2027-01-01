# Cara kerja dan panduan skill

[Indeks](README.md) · [Fase](FASE.md) · [Validasi](VALIDASI.md)

**Fasilitator** adalah peran koordinator. Ia merangkum keputusan pemilik, mencari fakta yang dapat diperiksa, memilih metode sesuai tugas, memeriksa hasil reviewer, dan menjaga satu daftar pekerjaan. Pemilik memilih arah produk dan trade-off material. Pelaksana menghasilkan artefak. Peninjau menguji bukti secara terpisah. Peran dapat dijalankan bergantian oleh orang yang sama, dengan pemeriksaan terpisah untuk keputusan berisiko.

## Pemilihan metode

| Kapan | Metode dan rujukan | Hasil yang diteruskan |
|---|---|---|
| Masalah masih luas | [Superpowers](https://github.com/obra/superpowers) · brainstorming | Nyatakan masalah, siapa yang memakainya dan dua atau tiga alternatif lengkap dengan konsekuensi. Tanyakan satu keputusan utama per giliran. |
| Istilah atau batas belum jelas | [Matt Pocock](https://github.com/mattpocock/skills) · grill-me, grill-with-docs, grilling, domain-modeling | Uji kasus konkret, rekomendasikan pilihan, dokumentasikan istilah di GLOSSARY dan keputusan di KEPUTUSAN setelah disepakati. Jangan menanyakan fakta yang dapat dicek. |
| Mengatur siklus produk | [BMAD](https://docs.bmad-method.org/start/how-bmad-works/) | Referensi pembagian peran dan kedalaman perencanaan. Gunakan sembilan fase proyek. Tidak perlu backlog atau agen BMAD kedua. |
| Memfasilitasi review prioritas | [pstack](https://github.com/cursor/plugins/tree/main/pstack/skills) · experience-first dan redesign-from-first-principles | Uji apakah tugas inti tetap selesai tanpa fitur baru. Hentikan perluasan bila biaya operasi belum terjawab. |
| Mencoba cara interaksi | [FigCraft](DESAIN.md) melalui MCP | Satu file lokal berisi alternatif, hasil render, catatan tugas, kesimpulan dan pertanyaan terbuka. |
| Menetapkan perilaku | [OpenSpec](https://github.com/Fission-AI/OpenSpec) · explore, propose, apply, archive | Perubahan di docs/openspec. Gunakan skenario sebagai acuan desain, tes, dan keputusan rilis. |
| Menetapkan batas komponen dan API | [pstack architect](https://github.com/cursor/plugins/tree/main/pstack/skills/architect) | Pemanggil, bentuk sukses dan kegagalan, asal data, pemulihan, serta keputusan arsitektur yang dapat diuji. |
| Mengurutkan implementasi | [pstack multi-phase plan](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/multi-phase-plan.md) dan Superpowers writing-plans | Satu pekerjaan per perilaku. Catat dependensi, pemilik file, bukti sebelum dan sesudah, risiko dan cara membatalkan. |
| Membangun setelah ada mandat implementasi | Superpowers test-driven-development dan [Matt Pocock TDD](https://github.com/mattpocock/skills) | Uji satu perilaku dari antarmuka pengguna atau kontrak, buktikan gagal untuk alasan yang benar, buat perubahan minimal, buktikan lulus. Tinjau perapihan sesudahnya. |
| Menantang hasil | [pstack interrogate](https://github.com/cursor/plugins/tree/main/pstack/skills/interrogate) dan Superpowers requesting-code-review | Reproduksi masalah pada artefak nyata. Pisahkan hipotesis, hasil percobaan dan temuan terverifikasi. Jangan menyebut review biasa sebagai pengujian multi-model. |
| Menutup pekerjaan | pstack prove-it-works dan Superpowers verification-before-completion | Jalankan pemeriksaan terbaru, baca hasilnya, cocokkan dengan skenario, laporkan keterbatasan dan tautkan bukti. |

Rujukan di atas adalah panduan penggunaan. Ketersediaan plugin berbeda antarperangkat. Salinan skill di .agents atau direktori pengguna tidak ikut menjadi dependensi aplikasi. Jika skill tidak tersedia, gunakan langkah tertulis dan sebutkan bagian yang tidak benar-benar dijalankan. Tidak ada kewajiban memasang seluruh framework.

## Siklus perubahan

1. **Explore.** Baca indeks, keputusan dan spesifikasi terkait. Nyatakan satu masalah nyata, batas, dugaan dan bukti yang akan mengubah pilihan. Eksplorasi desain boleh berjalan sebelum kontrak dikunci.
2. **Propose.** Satu folder perubahan berisi proposal.md, design.md bila lintas sistem, tasks.md dan specs/nama-kemampuan/spec.md. Gunakan ADDED untuk kemampuan baru, MODIFIED untuk persyaratan yang telah diarsipkan, REMOVED disertai alasan dan jalur pengganti. Mulai dari [contoh nyata](openspec/changes/ramadan-core/proposal.md).
3. **Tinjau.** Pastikan dampak terhadap pengguna lama, data, ketersediaan, desain dan biaya dijawab. Bila pilihan sulit dibalik, tulis catatan keputusan dengan konteks, alternatif, konsekuensi, bukti dan pemicu peninjauan. Untuk pilihan ringan, cukup perbarui catatan terkait.
4. **Apply.** Sesudah fase implementasi dimulai, telusuri pemanggil, kunci ruang file per pekerjaan, lalu kerjakan tiap skenario. Hindari mengubah kontrak bersama dari dua arah. Centang tugas hanya dengan bukti.
5. **Verify dan archive.** Validasi format, jalankan uji perilaku dan review, periksa perubahan terhadap data lama. Setelah benar-benar selesai, arsipkan perubahan dari direktori docs sesuai [panduan CLI](https://github.com/Fission-AI/OpenSpec/blob/main/docs/cli.md). Periksa hasil gabungan di openspec/specs dan perbarui tautan aktif di indeks. Jangan mengarsipkan usulan yang baru lolos pemeriksaan format.

Direktori kerja OpenSpec proyek ini adalah **docs**. Dari direktori itu, periksa perubahan lewat `openspec validate ramadan-core --type change --strict --no-interactive`. Jika CLI belum ada, gunakan `npm exec --yes --ignore-scripts --package=@fission-ai/openspec@2.5.0 -- openspec validate ramadan-core --type change --strict --no-interactive`. Tidak perlu inisialisasi kedua di root repositori.

## Format serah terima

- Fase dan ID pekerjaan, tujuan, keputusan yang sudah tetap, pertanyaan yang belum terjawab.
- Artefak dan versi yang diperiksa, file yang disentuh, tindakan yang dilakukan.
- Skenario, hasil harapan, hasil aktual, bukti dan hal yang belum diuji.
- Risiko tersisa, syarat berhenti, tindakan selanjutnya dan penanggung jawab.

Jika dukungan visual atau email belum ada, lanjutkan pekerjaan yang independen. Kirim pesan eksternal, migrasi produksi, pengeluaran, commit dan push mengikuti otorisasi pemilik secara terpisah.
