# Teman Ramadhan

**Fase aktif · 01 — Eksplorasi desain.** Arah produk dan cara kerja sudah disepakati. Belum ada desain terpilih atau izin untuk memigrasikan data. Pekerjaan pertama adalah membandingkan cara pengguna mengecek waktu, menyimpan satu catatan, dan menemukannya lagi.

> Buka aplikasi, tahu waktu berikutnya di kotamu, lanjutkan kegiatan, lalu lihat kembali perjalananmu saat Idulfitri.

## Mulai di sini

| Kebutuhan | Dokumen | Yang dicari |
|---|---|---|
| Menilai ide fitur | [Keputusan produk](KEPUTUSAN.md) | Ruang lingkup, prioritas, pengecualian dan keputusan yang masih terbuka |
| Menyamakan istilah | [Glosarium](GLOSSARY.md) | Makna hari, musim, status puasa dan data tersimpan |
| Memimpin pekerjaan | [Workflow dan skill](WORKFLOW.md) | Peran fasilitator, metode, sumber resmi dan aturan perubahan |
| Menentukan langkah selanjutnya | [Rencana fase](FASE.md) | Urutan, prasyarat, hasil dan syarat lanjut tanpa tenggat kalender |
| Memulai review desain | [Brief desain](DESAIN.md) | Referensi lokal, tugas uji, kondisi layar dan lembar penilaian |
| Memeriksa perilaku yang diusulkan | [Proposal OpenSpec](openspec/changes/ramadan-core/proposal.md) | Skenario, rancangan dan daftar pekerjaan rilis inti |
| Menilai sumber dan backend | [Kontrak API](API.md) | Inventaris lama, kandidat, validasi dan pemulihan data |
| Memeriksa bukti | [Validasi dan rilis](VALIDASI.md) | Skenario penerimaan, pengujian, keputusan rilis dan rollback |

## Aturan membaca

1. Keputusan terbaru pemilik produk mengubah rencana. Catat perubahan di KEPUTUSAN sebelum mengubah dokumen turunannya.
2. KEPUTUSAN menentukan arah. OpenSpec menyimpan perilaku terukur per perubahan. Isi folder changes masih usulan sampai lolos peninjauan dan pengujian. Belum ada spesifikasi hasil implementasi yang diarsipkan.
3. Perbarui status fase di FASE dan bukti di VALIDASI. Tautkan bukti dari revisi yang benar. Jika isi bertentangan, catat selisih pada perubahan terkait dan selesaikan sebelum mengimplementasikan bagian itu.
4. Simpan dokumentasi proyek di bawah docs. File desain sumber yang sudah ada tetap di lokasi asal. Jangan menyimpan token, ekspor akun, email pribadi, catatan ibadah asli, atau tangkapan layar berisi data pengguna di repositori publik.

## Riwayat, untuk konteks saja

- [Master plan lama](ramadan-2027/Masterplan.md), [konsep tiga tab](ramadan-2027/Konsep-dari-nol.md), [riset dan studi A/B/C](ramadan-2027/README.md), [draf login wajib](superpowers/specs/2027-01-01-ramadan-2027-rework-design.md). Abaikan tenggat, login wajib, katalog dan jumlah tab lama sebagai ketentuan rilis.
- [Catatan integrasi lama](API_DOCUMENTATION.md) dan [checklist lama](release-checklist.md) menjelaskan basis Vite/Supabase. Periksa ulang sebelum memakai contoh endpoint atau perintahnya.

**Handoff singkat** — Baca KEPUTUSAN, buka fase aktif, kerjakan keluaran fase itu saja. Bawa satu keputusan yang belum jelas beserta opsi, bukti, dan rekomendasi. Hindari membuka ulang pilihan yang sudah disepakati tanpa bukti baru.
