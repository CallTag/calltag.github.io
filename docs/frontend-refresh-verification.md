# Verifikasi frontend web — 10 November 2026

Jenis: software, utilitas keamanan konsumen. Identitas Nusantara Teal diselaraskan dengan Android. Komposisi collage, Funnel Display/Funnel Sans, ground sage, tombol pill, dan footer dark dipertahankan. Satu efek silk-folds dipakai di hero. Animasi masuk direktori darurat dilepas agar isinya langsung terlihat. Tidak memakai scene atau foto baru.

## Hasil yang diverifikasi

- Enam tes perilaku Node lulus: data unknown, tampilan awal, laporan gagal, respons HTML 200, metadata rilis, dan kelengkapan hasil filter posko. Kegagalan awal masing-masing direproduksi sebelum perbaikan.
- Pemeriksaan sintaks sembilan modul JavaScript lulus. ID DOM unik dan seluruh stylesheet lokal tersedia.
- Layout final 1440×900, 1024×768, 820×1180, 768×1024 dan 390×844: tidak ada temuan, termasuk uji judul sepanjang 48 karakter.
- Performa final: 0 FAIL / 2 WARN. Kedua WARN berasal dari tiga keluarga font (judul, teks, dan angka monospace). Pengukuran memakai Chromium CPU; bukan benchmark perangkat pengguna.
- Font WOFF2 dilayani lokal: empat berkas, sekitar 64 KiB, beserta tiga lisensi OFL. Halaman utama, privasi, dan ketentuan tidak lagi meminta font dari Google saat dibuka.
- Preview lokal mengembalikan HTTP 200: http://localhost:8000.

Laporan mesin: [layout final](verification/layout-final.json), [performa final](verification/perf-final.json), [audit lengkap](verification/consistency/report.json), [pemeriksaan lanjutan](verification/consistency-final/report.json), [pemeriksaan terarah](verification/consistency-targeted/report.json).

## Batas audit desain otomatis

Audit consistency **tidak sepenuhnya hijau**. Audit lengkap awal menghasilkan 69 FAIL / 65 WARN; pemeriksaan terarah berikutnya menghasilkan 23 FAIL / 24 WARN sebelum font dilokalkan dan selector judul FAQ diperbaiki. Jangan membaca laporan lama tersebut sebagai hasil layout final.

Masalah nyata yang ditangani: teks statistik melampaui panel, nomor darurat panjang bertumpuk, overflow kartu HP, panel tablet membesar melewati bagian, ruang kosong tablet, dan ketergantungan font eksternal yang sempat gagal dimuat.

Pengecualian yang ditinjau:

- `phone-number`: aplikasi memang mencari dan menyediakan nomor telepon. Nomor berasal dari data proyek/PRD, bukan kontak pemasaran yang dibuat untuk desain. Data contoh diberi label lokal; tugas ini tidak memverifikasi kebenaran seluruh kontak.
- `cut-text` pada tepi daftar posko: baris berikutnya terlihat sebagian di area yang dapat digulir. Semua 11 hasil tersedia; tidak ada pemotongan data untuk menyembunyikan entri.
- `copy-headings`: pendeteksi generik tidak mengenali beberapa kata benda Indonesia dan judul FAQ berbentuk pertanyaan.
- `card-family`: pemeriksa mengelompokkan kolom `.span-6` sebagai satu keluarga kartu, termasuk heading FAQ dan UI. Heading diselaraskan; UI dan teks umum tetap mempunyai peran tipografi sendiri.
- `section-air`, `section-gaps`, `one-section`: komposisi layar, ruang hasil pencarian yang dinamis, dan panel izin aplikasi dinilai seperti band pemasaran teks. Layout dan akses konten diperiksa lewat screenshot. Keputusan ini dipertahankan untuk fungsi portal.

Pemeriksaan ulang terarah memakai `--quick --no-sweep`; pemeriksaan interaksi lengkap tetap mengacu pada audit pertama. Tidak mengklaim seluruh audit consistency lolos.

## Artefak dan batas pengujian

Screenshot penuh: `screenshots/web-desktop.png` dan `screenshots/web-mobile.png`; tile per bagian berada di `screenshots/tiles/`. Screenshot viewport desktop/tablet/HP berada di `screenshots/layout/`.

Tidak ada foto, harga, jam operasional, alamat, atau nama merek baru yang diasumsikan. Tidak ada slot aset klien yang kosong. Tidak dilakukan panggilan, pengiriman laporan nyata, publikasi, atau perubahan backend. Preview dan semua perubahan tetap lokal.
