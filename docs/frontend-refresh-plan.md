# Penyelarasan frontend web CallTag

Jenis: software, utilitas keamanan konsumen Indonesia.
Deal dipertahankan dari halaman awal: hero collage, Funnel Display/Funnel Sans, sage, pill, footer dark, satu efek silk-folds pada hero ; moment pada Darurat dilepas agar direktori langsung terlihat tanpa animasi masuk. Brand diselaraskan dengan Android: Nusantara Teal #0F766E, latar hangat #F7F6F2. Tidak menyalin ulang atau mengubah berkas kit.

## Perubahan

1. Hero: kategori produk jelas, informasi Android 8.0+, dua aksi utama dan visual produk terbaca di HP. Klaim performa/biaya yang belum terbukti dihapus.
2. Pencarian: kontrol minimum 44–48px dan teks input 16px, hasil kosong/unknown jujur, data lokal dibedakan dari API. Laporan gagal mempertahankan isian dan tidak mengubah reputasi lokal seolah terkirim.
3. Fitur, direktori darurat, kanal resmi, unduh, FAQ dan footer: hierarki dan tepi seragam; konten penting dapat diakses di layar kecil. Tidak menyembunyikan field atau posko agar muat.
4. Navigasi: menu layar penuh tetap memakai sistem yang ada; formulir, filter dan tombol mempertahankan ID integrasi.

## Batasan dan verifikasi

Perubahan dipaketkan pada branch fitur `codex/frontend-mobile-refresh` untuk ditinjau sebelum merge ke `main`. Semua aset website yang sudah ada dipertahankan karena dipakai oleh runtime halaman. Angka dan kontak darurat dari data proyek dipertahankan; tidak membuat klaim legal/medis baru.

Tes perilaku: `node --test --test-isolation=none tests/frontend-state.test.mjs`. Enam kegagalan direproduksi, lalu enam tes lulus sesudah perbaikan: unknown tidak dianggap aman, halaman awal tidak otomatis mencari demo, kegagalan kirim laporan mempertahankan isian, respons HTML 200 bukan pengakuan laporan, rilis yang belum diverifikasi tidak disebut stabil, dan semua posko hasil filter tersedia sesuai hitungan.

Pemeriksaan visual: skrip Taste Skill consistency, layout, shoot, perf pada desktop/tablet/HP. Temuan yang berasal dari kit atau aturan generik yang bertentangan dengan direktori telepon nyata dicatat dengan alasan.
