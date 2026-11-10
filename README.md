# calltag.github.io (Portal Web & Aplikasi Interaktif CallTag Indonesia)

Portal web publik dan ruang kerja pencarian nomor untuk ekosistem **CallTag Indonesia**, dibangun di atas sistem desain satu-layar per bagian (`system.css`, `system.js`, `layout/`, `ui/`, `diagrams/`, `effects/`, `moments/`) serta modul Vanilla JavaScript berbasis `croot.js`.

## Struktur Direktori Utama

```text
calltag.github.io/
├── index.html                           # Halaman utama satu-layar per bagian (8 layar)
├── privacy.html                         # Kebijakan privasi UU PDP Nomor 27 Tahun 2022
├── terms.html                           # Ketentuan layanan dan lisensi Apache-2.0
├── icons-credits.json                   # Metadata atribusi ikon merek resmi
├── assets/
│   ├── system.css                       # Sistem grid 12 kolom, tipografi, warna, navigasi, dan footer
│   ├── system.js                        # Loader efek shader, tab klik, dan guard aksesibilitas
│   ├── layout/                          # Komposisi hero collage dan pemeriksa geometri layar
│   ├── ui/                              # Fragmen antarmuka produk (notify, checklist, toggles, apps)
│   ├── diagrams/                        # Diagram alur penyaringan panggilan lokal dan API
│   ├── effects/                         # Shader WebGL silk-folds dan fluted-glass
│   ├── moments/                         # Transisi scroll line-carries-colour
│   ├── backgrounds/                     # Ground CSS bg-dots dan bg-band
│   ├── icons/                           # Ikon lokal penuh warna (Android, SQLite, Go, GitHub)
│   └── js/
│       ├── app.js                       # Entry point portal dan konfigurasi URL API
│       ├── lib/
│       │   └── croot.js                 # Utilitas modular DOM dan HTTP Fetch JSON
│       ├── utils/
│       │   └── phone.js                 # Normalisasi nomor E.164 (+628...) dan taksonomi PRD
│       ├── data/
│       │   └── fallbackData.js          # Dataset komunitas lokal saat server API luring
│       └── modules/
│           ├── releaseDownloader.js     # Pengunduh dinamis APK dari GitHub Releases API
│           ├── phoneLookup.js           # Cek nomor langsung dan pengiriman laporan tag
│           ├── publicStats.js           # Statistik 6 taksonomi ancaman publik Indonesia
│           ├── emergencyDirectory.js    # 7 hotline nasional dan direktori posko daerah
│           └── officialChannels.js      # Panduan 5 kanal pengaduan resmi pemerintah
└── README.md
```

## Integrasi Endpoint REST API (`backend`)

1. `GET https://api.github.com/repos/CallTag/CallTag/releases/latest` (Pengunduh rilis APK dinamis)
2. `GET /health` (Pemeriksaan status koneksi server Go `gocroot`)
3. `GET /api/v1/phones/{e164}` dan `GET /api/v1/phones/{e164}/reports` (Pencarian reputasi nomor dan riwayat laporan)
4. `POST /api/v1/reports` (Pengiriman laporan tag nomor langsung dari portal)
5. `GET /api/v1/stats/public` (Distribusi 6 taksonomi ancaman telepon Indonesia)
6. `GET /api/v1/emergency/national` dan `GET /api/v1/emergency/local` (Direktori darurat nasional 112/113 dan posko daerah)
7. `GET /api/v1/official-channels` (Panduan 5 kanal resmi: AduanNomor.id, IASC OJK, Satgas PASTI 157, Patroli Siber Polri, dan SP4N LAPOR)
