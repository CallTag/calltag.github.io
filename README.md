# calltag.github.io (Portal Web & Aplikasi Interaktif CallTag Indonesia)

Portal web publik dan ruang kerja pencarian nomor untuk ekosistem **CallTag Indonesia**, dibangun di atas sistem desain satu-layar per bagian (`system.css`, `system.js`, `layout/`, `ui/`, `effects/silk-folds/`) serta modul Vanilla JavaScript berbasis `croot.js` di bawah lisensi **GNU GPLv3**.

## Struktur Direktori Utama

```text
calltag.github.io/
├── index.html                           # Halaman utama satu-layar per bagian (8 layar)
├── privacy.html                         # Kebijakan privasi UU PDP Nomor 27 Tahun 2022
├── terms.html                           # Ketentuan layanan dan lisensi GNU GPLv3
├── assets/
│   ├── calltag.css                      # Gaya khusus modul CallTag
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
│       ├── app.js                       # Entry point portal dan konfigurasi URL API
│       ├── lib/
│       │   └── croot.js                 # Utilitas modular DOM dan HTTP Fetch JSON
│       ├── utils/
│       │   └── phone.js                 # Normalisasi nomor E.164 (+628...) dan taksonomi PRD
│       ├── data/
│       │   └── fallbackData.js          # Dataset contoh lokal saat server API luring
│       └── modules/
│           ├── releaseDownloader.js     # Pengunduh dinamis APK dari GitHub Releases API
│           ├── phoneLookup.js           # Cek nomor langsung dan sanggahan koreksi pemilik
│           ├── publicStats.js           # Statistik 6 taksonomi ancaman publik Indonesia
│           ├── emergencyDirectory.js    # 7 hotline nasional dan direktori posko daerah
│           └── officialChannels.js      # Panduan 5 kanal pengaduan resmi pemerintah
├── tests/
│   └── frontend-state.test.mjs          # Unit test kontrak dan keamanan modul portal web
└── README.md
```

## Integrasi Endpoint REST API (`backend`)

1. `GET https://api.github.com/repos/CallTag/CallTag/releases/latest` (Pengunduh rilis APK dinamis)
2. `GET /health` (Pemeriksaan status koneksi server Go `gocroot`)
3. `GET /api/v1/phones/{e164}` dan `GET /api/v1/phones/{e164}/reports` (Pencarian reputasi nomor dan riwayat laporan)
4. `POST /api/v1/disputes` dan `GET /api/v1/disputes/{id}` (Pengajuan & pelacakan sanggahan pemilik nomor; pengiriman laporan `#Tag` baru dilakukan via aplikasi Android)
5. `GET /api/v1/stats/public` (Distribusi 6 taksonomi ancaman telepon Indonesia)
6. `GET /api/v1/emergency/national` dan `GET /api/v1/emergency/local` (Direktori darurat nasional 112/113 dan posko daerah)
7. `GET /api/v1/official-channels` (Panduan 5 kanal resmi: AduanNomor.id, IASC OJK, Satgas PASTI 157, Patroli Siber Polri, dan SP4N LAPOR)
