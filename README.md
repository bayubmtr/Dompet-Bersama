<div align="center">
  <img src="public/logo.svg" width="96" alt="Dompet Bersama logo" />

  # Dompet Bersama

  **Kelola uang bareng tanpa kehilangan jejak.**  
  Aplikasi keuangan kolaboratif, offline-first, dan tersedia untuk web serta Android.

  [![Live Demo](https://img.shields.io/badge/demo-live-6d5dfc?style=for-the-badge)](https://dompet.bayubmtr.my.id)
  [![Android CI](https://img.shields.io/github/actions/workflow/status/bayubmtr/Dompet-Bersama/android-ci.yml?branch=main&label=android%20ci&style=for-the-badge)](https://github.com/bayubmtr/Dompet-Bersama/actions/workflows/android-ci.yml)
  [![React 19](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react&logoColor=111827)](https://react.dev)
  [![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
  [![Android 16](https://img.shields.io/badge/Android-API%2036-3ddc84?style=for-the-badge&logo=android&logoColor=white)](https://developer.android.com/about/versions/16)

  [Coba aplikasi](https://dompet.bayubmtr.my.id) · [Download Android](https://dompet.bayubmtr.my.id/dompet-bersama.apk) · [Laporkan bug](https://github.com/bayubmtr/Dompet-Bersama/issues/new) · [Minta fitur](https://github.com/bayubmtr/Dompet-Bersama/issues/new)
</div>

![Tampilan login Dompet Bersama](docs/screenshots/login.jpg)

## Kenapa Dompet Bersama?

Mengatur uang bersama pasangan, keluarga, tim, atau proyek sering berakhir di spreadsheet dan chat yang tercecer. Dompet Bersama menyatukan transaksi, anggaran, target, utang, laporan, dan anggota grup dalam satu tempat—tetap bisa dipakai saat koneksi buruk dan akan menyelaraskan perubahan ketika aplikasi aktif kembali.

## Fitur utama

| | Fitur | Yang bisa dilakukan |
|---|---|---|
| 💸 | **Transaksi bersama** | Tambah, edit, hapus, filter, dan pantau pemasukan maupun pengeluaran setiap anggota. |
| 📷 | **Scan struk** | Ekstraksi teks struk langsung di perangkat menggunakan Tesseract.js. |
| 🎯 | **Anggaran** | Atur batas bulanan per kategori dan dapatkan peringatan saat mendekati limit. |
| 🐷 | **Target tabungan** | Pantau nominal, tenggat, dan progres target bersama. |
| 🤝 | **Utang & piutang** | Catat pemberi, peminjam, sisa pembayaran, dan status pelunasan. |
| 📊 | **Laporan visual** | Ringkasan arus kas, kategori, tren bulanan, dan kontribusi tiap anggota. |
| 👥 | **Grup & peran** | Undangan grup dengan role owner, admin, dan member, termasuk transfer kepemilikan. |
| 📴 | **Offline-first** | Perubahan disimpan lokal, diantrikan, lalu direkonsiliasi dengan server setelah online atau aplikasi dibuka kembali. |
| 📱 | **Web, PWA & Android** | Satu pengalaman responsif untuk browser, instalasi PWA, dan aplikasi native berbasis Capacitor. |

## Cara kerjanya

```mermaid
flowchart LR
    UI["React + Vite<br/>Web / PWA / Android"]
    LOCAL["Local state<br/>Offline queue"]
    API["Hono API<br/>Cloudflare Workers"]
    DB[("Cloudflare D1")]

    UI <--> LOCAL
    LOCAL <-->|"Authenticated sync"| API
    API <--> DB
```

- Operasi lokal langsung memperbarui UI agar aplikasi tetap responsif.
- Perubahan online dimasukkan ke antrean sinkronisasi per grup.
- Worker memvalidasi JWT, keanggotaan, role, dan kepemilikan data.
- Soft delete dan timestamp update menjaga kompatibilitas data lama saat rekonsiliasi.

## Tech stack

| Bagian | Teknologi |
|---|---|
| Frontend | React 19, Vite 8, React Router, Chart.js |
| Mobile | Capacitor 8, Android 16 / API 36, JDK 21 |
| Backend | Hono di Cloudflare Workers |
| Database | Cloudflare D1 / SQLite |
| OCR | Tesseract.js |
| CI/CD | GitHub Actions, Wrangler, Gradle |

## Mulai secara lokal

### Prasyarat

- Node.js 22+
- npm 10+
- Wrangler CLI melalui dependency proyek
- JDK 21 dan Android SDK 36 hanya jika ingin build Android

### Instalasi

```bash
git clone git@github.com:bayubmtr/Dompet-Bersama.git
cd Dompet-Bersama
npm ci
cp .env.example .env
cp backend/.dev.vars.example backend/.dev.vars
```

Siapkan D1 lokal dan jalankan backend:

```bash
npm run be:d1:init:local
npm run be:dev
```

Pada terminal lain, jalankan frontend:

```bash
npm run dev
```

Buka `http://localhost:5173`.

## Quality checks

```bash
npm run lint
npm run typecheck
npm run build
npm run be:typecheck
npm run android:check
```

GitHub Actions menjalankan lint, type-check, unit test Android, Android lint, dan debug build untuk setiap pull request. Push ke `main` selalu memvalidasi dan mendeploy API serta web. Signed APK/AAB hanya dibangun ulang jika source web/mobile atau dependency aplikasi berubah; deployment backend/dokumentasi memakai kembali APK produksi yang sudah ada agar pipeline lebih cepat. Build Android juga dapat dipaksa melalui input `build_android` saat menjalankan workflow production secara manual.

### GitHub Variables dan Secrets

Tambahkan repository variable berikut melalui **Settings → Secrets and variables → Actions → Variables**:

- `VITE_API_URL` — URL publik backend, misalnya `https://dompet-api.bayubmtr.my.id`
- `VITE_GOOGLE_WEB_CLIENT_ID` — OAuth Client ID publik untuk Sign in with Google di web dan Android

Backend membutuhkan secret/variable Worker `GOOGLE_WEB_CLIENT_ID` dengan nilai Client ID yang sama. Sebelum deploy backend pertama kali, jalankan migrasi aditif `npm run be:d1:migrate:google-auth`. Migrasi ini hanya menambah identitas Google dan tidak mengubah login password maupun data user lama.

Nilai `VITE_*` ikut dibundel ke aplikasi frontend dan tidak boleh digunakan untuk menyimpan password, token privat, atau signing key. Workflow akan berhenti jika `VITE_API_URL` belum tersedia.

## Build Android

Sinkronkan web bundle ke proyek Capacitor:

```bash
npm run android:update
```

Build lokal memerlukan JDK 21. Release resmi dibuat oleh workflow [`Android Release`](.github/workflows/android-release.yml) ketika tag SemVer seperti `v1.1.0` di-push. Workflow menghasilkan signed APK dan AAB, kemudian melampirkannya ke GitHub Release.

Untuk membuat release Android, tambahkan repository secrets berikut melalui **Settings → Secrets and variables → Actions → Secrets**:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `JWT_SECRET`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

> [!IMPORTANT]
> Simpan release keystore dan password di lokasi aman yang terpisah. Kehilangan release key dapat menghalangi distribusi update untuk aplikasi yang sudah terpasang.

## Deployment Cloudflare

Set secret JWT dan deploy Worker:

```bash
npx wrangler secret put JWT_SECRET --config backend/wrangler.jsonc
npm run be:deploy
```

Deploy frontend ke Cloudflare Pages:

```bash
npm run deploy:web
```

Deployment production normal dilakukan otomatis oleh workflow [`Production Build and Deploy`](.github/workflows/deploy-production.yml). APK signed terbaru tersedia dari tombol **Download App Android** di halaman login atau langsung melalui `/dompet-bersama.apk`. APK tidak disimpan di Git. Workflow hanya membangunnya ulang saat perubahan memengaruhi aplikasi Android, sementara deployment lain mempertahankan APK produksi sebelumnya pada bundle Cloudflare Pages.

### Kebijakan update Android

Setiap signed build menerbitkan metadata `/android-release.json` secara otomatis. Batas versi Android yang masih didukung diatur melalui [`public/android-update-policy.json`](public/android-update-policy.json):

- `minimumSupportedVersionCode: 0` — semua versi yang memiliki pemeriksa update masih boleh digunakan; update terbaru dapat disembunyikan per versi.
- Isi dengan `versionCode` dari `/android-release.json` — semua build di bawah angka tersebut terkunci dan wajib memperbarui APK.

Mengubah file policy saja tidak memicu build Android. Workflow mempertahankan APK dan metadata release terakhir, lalu hanya mendeploy policy baru. Jangan menetapkan minimum melebihi `versionCode` release terbaru; aplikasi mengabaikan policy yang tidak valid agar kesalahan konfigurasi tidak mengunci pengguna.

### Upgrade database lama

Migrasi sinkronisasi bersifat additive: menambah metadata dan index tanpa menghapus record lama. Tetap buat backup sebelum migration production:

```bash
npx wrangler d1 export dompet-bersama-db \
  --remote \
  --config backend/wrangler.jsonc \
  --output dompet-bersama-backup.sql

npm run be:d1:migrate:sync
```

Urutan deployment yang aman:

1. Backup D1.
2. Terapkan migration satu kali.
3. Deploy backend Worker.
4. Deploy frontend web dan Android.

## Struktur proyek

```text
.
├── src/                    # React application
├── backend/                # Hono Worker, D1 schema, migrations
├── android/                # Native Capacitor Android project
├── public/                 # PWA and public web assets
├── scripts/                # Build preparation scripts
└── .github/workflows/      # Android CI and signed release
```

## Kontribusi

Kontribusi sangat diterima. Untuk perubahan besar, buka issue terlebih dahulu agar desain dan kompatibilitas data dapat didiskusikan.

1. Fork repository.
2. Buat branch: `git checkout -b feat/nama-fitur`.
3. Jalankan seluruh quality checks.
4. Buat commit yang jelas.
5. Kirim pull request beserta konteks dan screenshot jika mengubah UI.

Menemukan celah keamanan? Gunakan [private security advisory](https://github.com/bayubmtr/Dompet-Bersama/security/advisories/new), jangan mempublikasikan detail sensitif melalui issue umum.

## Dukung proyek ini

Kalau Dompet Bersama membantu pekerjaan atau menginspirasi proyekmu:

- Beri ⭐ agar lebih mudah ditemukan developer lain.
- Bagikan pengalaman dan ide melalui Discussions atau Issues.
- Kontribusikan perbaikan kecil maupun fitur baru.

<div align="center">
  <strong>Dibuat untuk membuat urusan uang bersama terasa lebih sederhana.</strong>
  <br/><br/>
  <a href="https://github.com/bayubmtr/Dompet-Bersama/stargazers">
    <img src="https://img.shields.io/github/stars/bayubmtr/Dompet-Bersama?style=social" alt="Star Dompet Bersama on GitHub" />
  </a>
</div>
