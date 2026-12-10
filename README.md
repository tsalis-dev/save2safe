<div align="center">

<a href="#galeri-tampilan">
  <img src="./docs/assets/showcase/save2safe-poster.jpg" alt="save2safe — Atur Keuangan Lebih Tenang" width="100%" />
</a>

<br />
<br />

<h1>SAVE 2 SAFE</h1>

<p>
  <strong>Aplikasi Android pengatur keuangan pribadi &amp; rumah tangga — 100% lokal di HP, cepat dicatat, tanpa akun, dan tanpa server.</strong>
</p>

<p>
  <a href="https://github.com/tsalis-dev/save2safe/releases/download/v1.1.0/save2safe-v1.1.0.apk">
    <img src="./docs/assets/showcase/btn-download-apk.svg" alt="Download APK Android save2safe v1.1.0" height="54" />
  </a>
  &nbsp;&nbsp;
  <a href="https://github.com/tsalis-dev/save2safe/releases/latest">
    <img src="./docs/assets/showcase/btn-release-notes.svg" alt="Catatan Rilis GitHub Releases" height="54" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Version-1.1.0-111315?style=for-the-badge" alt="Version 1.1.0" />
  <img src="https://img.shields.io/badge/Platform-Android%20APK-12A569?style=for-the-badge&logo=android&logoColor=white" alt="Android APK" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Offline-1E7CE8?style=for-the-badge" alt="100% Offline" />
  <img src="https://img.shields.io/badge/React%20Native-Expo%20%2B%20TypeScript-7C5CFA?style=for-the-badge&logo=expo&logoColor=white" alt="Expo TypeScript" />
  <img src="https://img.shields.io/badge/Storage-SQLite%20%2B%20Zip%20Backup-E66A22?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite Local" />
</p>

<p>
  <a href="#download--instalasi">Download APK</a> •
  <a href="#fitur-unggulan">Fitur Unggulan</a> •
  <a href="#galeri-tampilan">Galeri Tampilan</a> •
  <a href="#arsitektur--kualitas-kode">Arsitektur</a> •
  <a href="#menjalankan-proyek">Build Lokal</a>
</p>

</div>

---

## Tentang `save2safe`

**`save2safe`** dirancang agar pencatatan keuangan harian terasa ringan, cepat, dan sepenuhnya berada di kendali pemilik HP. Seluruh catatan pemasukan, pengeluaran, budget, tagihan rutin, tabungan, cicilan, hingga foto struk disimpan secara lokal menggunakan **SQLite** tanpa memerlukan koneksi internet, login, maupun layanan cloud pihak ketiga.

Antarmukanya dibangun dengan **Original Design System V3.3** (*Obsidian Charcoal*, *Warm Alabaster*, kartu brankas warna solid tanpa efek neon, *Split Floating Dock*, ikon vektor SVG buatan sendiri, **Light & Dark Mode**, serta animasi UI-thread 60fps).

---

## Fitur Unggulan

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Multi-Dompet &amp; Safe Vault Cards</h3>
      Kelola uang tunai, rekening bank, e-wallet, hingga dana tabungan dalam satu tempat. Lengkap dengan transfer antar-dompet (plus opsi biaya admin), penyesuaian saldo instan, dan grafik tren harian per dompet.
    </td>
    <td width="50%" valign="top">
      <h3>Input Cepat + Kalkulator &amp; Foto Struk</h3>
      Catat transaksi dalam hitungan detik menggunakan keypad kalkulator bawaan (4&times;4). Lampirkan foto nota dari kamera atau galeri dengan kompresi otomatis hemat memori &amp; preview zoom layar penuh.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Analisis Visual &amp; <code>Safe Meter</code></h3>
      Pantau kesehatan arus kas lewat skor <strong>Safe Meter</strong>, grafik perbandingan pemasukan vs pengeluaran 6 bulan terakhir, serta rincian kategori pengeluaran terbesar.
    </td>
    <td width="50%" valign="top">
      <h3>Pos Budget &amp; Siklus Gajian Fleksibel</h3>
      Atur batas anggaran bulanan per kategori dengan indikator status otomatis (<em>Aman</em>, <em>Waspada</em>, <em>Overbudget</em>) dan tanggal awal siklus yang bebas disesuaikan dengan tanggal gajian (<code>1–31</code>).
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Tagihan Rutin &amp; Notifikasi Lokal</h3>
      Jadwalkan tagihan listrik, internet, iuran, atau gaji bulanan. Mendukung mode <strong>Konfirmasi 1-Klik</strong> (bisa ubah nominal langsung di Beranda sebelum potong saldo) maupun mode <strong>Catat Otomatis</strong>.
    </td>
    <td width="50%" valign="top">
      <h3>Target Tabungan &amp; Dana Darurat</h3>
      Buat berbagai brankas tujuan menabung untuk keluarga dan pribadi. Setiap setoran atau penarikan langsung terhubung secara atomik dengan saldo dompet sumber.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Hutang, Piutang &amp; Cicilan</h3>
      Catat pinjaman dan angsuran bertahap lengkap dengan riwayat pembayaran, pengingat jatuh tempo lokal (H-2), opsi batal bayar, dan perubahan status lunas otomatis saat sisa mencapai nol.
    </td>
    <td width="50%" valign="top">
      <h3>Backup <code>.zip</code> Penuh &amp; Dark Mode V3.3</h3>
      Cadangkan dan pulihkan seluruh data dalam 1 file <code>.zip</code> (database SQLite + seluruh foto struk + validasi integritas). Dilengkapi pengingat backup berkala dan pilihan tema <strong>Otomatis / Terang / Gelap</strong>.
    </td>
  </tr>
</table>

---

## Galeri Tampilan

Seluruh 16 layar aplikasi dirancang konsisten dalam Bahasa Indonesia & Rupiah (`Rp`), dengan tombol taktil dan transisi halaman natif yang mulus.

### Beranda, Multi-Dompet, Riwayat & Detail Struk
<img src="./docs/assets/screenshots/design-v3-row1-core.png" alt="Beranda, Multi-Dompet, Detail Dompet, Riwayat Transaksi, dan Detail Struk" width="100%" />

### Catat Cepat (+ Kalkulator), Transfer, Analisis `Safe Meter` & Pos Budget
<img src="./docs/assets/screenshots/design-v3-row2-input-analytics.png" alt="Kalkulator Transaksi, Transfer Dompet, Tambah Dompet, Analisis Safe Meter, dan Pos Budget" width="100%" />

### Tagihan Rutin, Target Tabungan, Hutang/Cicilan & Pengaturan Backup `.zip`
<img src="./docs/assets/screenshots/design-v3-row3-plan-settings.png" alt="Tagihan Rutin, Tambah Jadwal, Tabungan, Hutang Cicilan, dan Pengaturan Backup" width="100%" />

<details>
  <summary><strong>Lihat Design System V3 &amp; 16 Custom SVG Asset Kit</strong></summary>
  <br />
  <img src="./docs/assets/screenshots/design-v3-00-brand-assets.png" alt="save2safe Design System V3 dan 16 Custom SVG Icons" width="100%" />
</details>

---

## Arsitektur & Kualitas Kode

| Aspek | Implementasi di `save2safe` |
| :--- | :--- |
| **Integritas Saldo** | Seluruh nominal disimpan sebagai **bilangan bulat (`INTEGER`) Rupiah penuh** (nol kesalahan pembulatan float). Setiap mutasi saldo dibungkus dalam **transaksi SQLite atomik**. |
| **Animasi 60fps** | Dibangun di UI thread menggunakan **React Native Reanimated v4** (*tactile press scale*, *gliding segmented control*, *gliding floating dock*, *animated progress bar*, + dukungan *Reduced Motion*). |
| **Performa List** | Virtualisasi `SectionList` + komponen baris ter-memo (`React.memo`) untuk menjaga scroll tetap halus pada ratusan hingga ribuan catatan transaksi. |
| **Kompresi & Kebersihan File** | Foto struk otomatis dikompresi (`maxWidth 1080px`, JPEG `0.7`) ke storage lokal aplikasi dan otomatis terhapus saat diganti atau transaksi dihapus. |
| **Pengujian Otomatis** | **14 test suites · 60 unit &amp; E2E integration tests** (Jest + SQLite in-memory ketat non-nested transaction) mencakup kalkulator, tanggal lokal, siklus gajian, ledger atomik, budget, recurring, tabungan, hutang, arsip `.zip`, dan uji siklus penuh 9 modul. |

### Tech Stack

- **Core**: React Native · Expo SDK 58 · TypeScript · Expo Router
- **Database & Backup**: `expo-sqlite` · `jszip` · `expo-file-system` · `expo-sharing` · `expo-document-picker`
- **UI & Motion**: `react-native-reanimated` v4 · `react-native-gesture-handler` · `react-native-svg` · `expo-haptics`
- **Media & Pengingat**: `expo-image` · `expo-image-picker` · `expo-image-manipulator` · `expo-notifications`
- **Testing & Build**: Jest · Android Gradle Release (R8 minification, resource shrinking, `arm64-v8a` & `armeabi-v7a`)

---

## Download & Instalasi

Langsung unduh file `.apk` rilis resmi untuk HP Android tanpa perlu kompilasi sendiri:

<p>
  <a href="https://github.com/tsalis-dev/save2safe/releases/download/v1.1.0/save2safe-v1.1.0.apk">
    <img src="./docs/assets/showcase/btn-download-apk.svg" alt="Download APK Android save2safe v1.1.0" height="54" />
  </a>
</p>

| Detail Rilis | Keterangan |
| :--- | :--- |
| **File APK** | [`save2safe-v1.1.0.apk`](https://github.com/tsalis-dev/save2safe/releases/download/v1.1.0/save2safe-v1.1.0.apk) (`51,18 MB`) |
| **Kompatibilitas** | Android `7.0+` (`minSdk 24`, `targetSdk 36`) · Universal HP fisik (`arm64-v8a` & `armeabi-v7a`) |
| **Privasi** | 100% Offline · Tanpa akun, tanpa server, tanpa iklan |
| **SHA-256** | `ee2dc1a186e7193d127b71d8c8d46dd46cba37bd6e77ebfdb607d8948f96f536` |

### Cara Pasang / Update di HP Android
1. Ketuk tombol **Download APK Android** di atas dari HP (atau unduh di PC lalu kirim ke HP).
2. Buka file `save2safe-v1.1.0.apk`, aktifkan izin **Instal dari sumber tidak dikenal (*Install unknown apps*)** bila diminta Android, lalu ketuk **Instal** *(atau **Update** bila sudah memasang versi sebelumnya — seluruh data lokal tetap utuh)*.
3. Selesai — buka **`save2safe`** dan mulai catat keuangan langsung secara offline.

---

## Menjalankan Proyek

### Prasyarat
- Node.js `v20+`
- Android Studio / Android SDK & JDK `17+` (untuk build `.apk` lokal) atau Expo Go (untuk preview langsung di HP)

### Instalasi & Menjalankan Preview
```bash
# 1. Clone repository
git clone https://github.com/tsalis-dev/save2safe.git
cd save2safe

# 2. Pasang dependensi
npm install

# 3. Verifikasi TypeScript & seluruh 60 unit/E2E tests
npm run typecheck
npm test

# 4. Jalankan server preview (Expo Go di HP Android)
npx expo start
```

### Build `.apk` Rilis Android
```bash
# Generate proyek native Android & kompilasi release APK
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease
# Hasil build: android/app/build/outputs/apk/release/app-release.apk
```

> Alternatif cloud build melalui EAS Build juga tersedia di [`eas.json`](./eas.json):
> `npx eas-cli build -p android --profile production`

---

<div align="center">
  <p>
    <strong>save2safe v1.1.0</strong><br />
    <sub>Dibuat untuk pengelolaan keuangan pribadi &amp; rumah tangga yang cepat, privat, dan sepenuhnya offline.</sub>
  </p>
</div>
