# calltag.my.id (Portal Web CallTag Indonesia)

Portal web publik dan ruang kerja pencarian nomor untuk ekosistem **CallTag Indonesia**, dihosting via GitHub Pages (`calltag.github.io` → `calltag.my.id`), dibangun di atas sistem desain satu-layar per bagian (`system.css`, `system.js`, `layout/`, `ui/`, `effects/silk-folds/`) serta modul Vanilla JavaScript berbasis `croot.js` di bawah lisensi **GNU GPLv3**.

## Struktur Direktori Utama

```text
calltag.github.io/
├── CNAME                                # Custom domain GitHub Pages (calltag.my.id)
├── index.html                           # Halaman utama CallTag v2 (8 layar + dialog unduh Android)
├── privacy.html                         # Kebijakan privasi sinkronisasi kontak & retensi data
├── terms.html                           # Ketentuan layanan dan lisensi GNU GPLv3
├── assets/
│   ├── calltag.css                      # Gaya khusus modul CallTag & dialog unduh Android
│   ├── system.css                       # Sistem grid 12 kolom, tipografi, warna, navigasi, dan footer
│   ├── system.js                        # Loader efek shader, tab klik, dan guard aksesibilitas
│   ├── fonts/                           # Webfont lokal Funnel Display, Funnel Sans, DM Mono
│   ├── layout/                          # Komposisi hero collage (`layout.css`, `layout.js`)
│   ├── motion/                          # Utilitas transisi (`motion.css`, `motion.js`)
│   ├── ui/                              # Fragmen antarmuka aktif (notify, checklist, toggles, integrations)
│   ├── effects/                         # Shader WebGL silk-folds
│   ├── backgrounds/                     # Ground CSS bg-dots dan bg-band
│   ├── icons/                           # Ikon lokal penuh warna (Android, SQLite, Go, GitHub)
│   └── js/
│       ├── app.js                       # Entry point portal web
│       ├── lib/
│       │   ├── apiConfig.js             # Konfigurasi terpusat URL backend API
│       │   └── croot.js                 # Utilitas modular DOM dan HTTP Fetch JSON
│       ├── utils/
│       │   └── phone.js                 # Normalisasi nomor E.164 (+628...) dan taksonomi PRD
│       ├── data/
│       │   └── fallbackData.js          # Dataset contoh lokal saat server API luring
│       └── modules/
│           ├── releaseDownloader.js     # Pengunduh dinamis APK dari GitHub Releases API
│           ├── phoneLookup.js           # Cek reputasi web hybrid, dialog unduh Android, & sanggahan
│           ├── publicStats.js           # Statistik 6 taksonomi ancaman publik Indonesia
│           ├── emergencyDirectory.js    # 7 hotline nasional dan direktori posko daerah
│           └── officialChannels.js      # Panduan 5 kanal pengaduan resmi pemerintah
├── tests/
│   └── frontend-state.test.mjs          # Unit test kontrak, auto-probe API HTTPS, dialog, & keamanan
└── README.md
```

## Integrasi Endpoint REST API (`backend`)

1. `GET https://api.github.com/repos/CallTag/CallTag/releases/latest` (Pengunduh rilis APK dinamis)
2. `GET /health` (Pemeriksaan status koneksi server Go `gocroot`)
3. `GET /api/v1/phones/{e164}` dan `GET /api/v1/phones/{e164}/reports` (Pencarian reputasi spam & nomor resmi terverifikasi; variasi tag kontak komunitas dikunci khusus pengguna login di Android)
4. `POST /api/v1/disputes` dan `GET /api/v1/disputes/{id}` (Pengajuan & pelacakan sanggahan pemilik nomor)
5. `GET /api/v1/stats/public` (Distribusi 6 taksonomi ancaman telepon Indonesia)
6. `GET /api/v1/emergency/national` dan `GET /api/v1/emergency/local` (Direktori darurat nasional 112/113 dan posko daerah)
7. `GET /api/v1/official-channels` (Panduan 5 kanal resmi: AduanNomor.id, IASC OJK, Satgas PASTI 157, Patroli Siber Polri, dan SP4N LAPOR)

## Menjalankan & Menguji Lokal

```bash
# Pratinjau portal web di http://localhost:8082
python3 -m http.server 8082

# Jalankan seluruh unit test portal web
node --test tests/*.mjs
```

