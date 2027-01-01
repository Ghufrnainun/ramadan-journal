# Pertimbangan rancangan

## Context

Basis yang diperiksa menggunakan Vite dan Supabase. Ada beberapa rancangan UI dan belum ada pilihan final. [Brief eksplorasi](../../../DESAIN.md) menetapkan kebutuhan lintas layar. [Rencana API](../../../API.md) memisahkan kontrak dari penyedia.

## Goals / Non-Goals

Pastikan waktu tepat untuk cakupan yang didukung, aktivitas dapat dicatat tanpa login, catatan privat dapat dipulihkan dan arsip terpisah. Hindari penggantian seluruh sistem sekaligus, fitur sosial, dan ketergantungan pada penerbit tertentu sebelum bukti tersedia.

## Decisions

- Pisahkan waktu lokal kota dan identitas musim dari tampilan. Perubahan kota memuat konteks baru tanpa mengubah tanggal catatan lama.
- Simpan tulisan di perangkat sebelum mengirim. Tampilkan status berdasarkan konfirmasi yang benar-benar diterima. Jangan menunda penulisan hanya karena pemuatan jadwal.
- Hitung angka rekap dengan filter musim sebelum mengagregasi. Efek visual tidak menjadi sumber data.
- Tentukan asal data bacaan berdasarkan edisi. Jika penerbit belum dikonfirmasi, lanjutkan prototipe dengan contoh sintetis.

## Risks / Trade-offs

Tamu bisa kehilangan data ketika membersihkan penyimpanan. Jelaskan sebelum mengandalkan penyimpanan lokal dan sediakan ekspor. Satu sumber kalender otomatis dapat berbeda dari praktik setempat. Tampilkan sumber dan status, hentikan perluasan bila belum tervalidasi. Sinkronisasi lintas perangkat menambah konflik yang harus ditangani tanpa menimpa tulisan.

## Migration Plan

Bandingkan layanan lama dan jalur Cloudflare di lingkungan uji. Pilih perubahan minimum yang memenuhi syarat. Simulasikan impor berulang, pemulihan dan jalur tulis tunggal sebelum perpindahan apa pun. Pengalihan produksi tetap terpisah.

## Open Questions

Bawa alternatif navigasi dan bentuk perjalanan ke fase 01, status lintas malam ke fase 02, serta daftar [kandidat dan pertanyaan email](../../../API-RISET.md) ke fase 03. Jangan menganggap kandidat sudah disetujui.
