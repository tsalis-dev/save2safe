# save2safe

Aplikasi Android (`.apk`) pengatur keuangan pribadi & rumah tangga **100% lokal / offline tanpa server**, dibangun menggunakan **React Native, Expo, TypeScript, dan SQLite**.

---

## Fitur Utama
- **Multi-Dompet & Transfer**: Kelola uang tunai, rekening bank, dan e-wallet dalam satu tempat, lengkap dengan transfer antar-dompet dan penyesuaian saldo.
- **Pencatatan Cepat + Kalkulator Nominal**: Catat pemasukan & pengeluaran dalam hitungan detik dengan keypad kalkulator bawaan.
- **Lampiran Foto Struk Hemat Memori**: Potret atau pilih foto nota belanja yang otomatis dikompresi dan disimpan di memori lokal HP.
- **Pos Budget Bulanan (Siklus Gajian Fleksibel)**: Pantau batas anggaran belanja dapur, tagihan, dan kebutuhan pribadi sesuai tanggal siklus gajian.
- **Tagihan & Transaksi Rutin**: Pengingat notifikasi lokal dengan konfirmasi 1-klik (bisa ubah nominal sebelum potong saldo) maupun opsi catat otomatis.
- **Target Tabungan & Dana Darurat**: Pantau progres menabung untuk tujuan keluarga dan pribadi.
- **Catatan Hutang, Piutang & Cicilan**: Pantau pinjaman, jadwal jatuh tempo, dan riwayat pelunasan yang terhubung langsung ke saldo dompet.
- **Laporan Visual & Backup `.zip` Penuh**: Grafik arus kas interaktif (`Safe Meter`, grafik 6 bulan, tren dompet) serta fitur Backup & Restore 1-klik (`.zip` berisi database SQLite + seluruh foto struk).
- **Mode Gelap (Dark Mode V3.3) & Animasi Halus 60fps**: Pilihan tema `Otomatis / Terang / Gelap` dan animasi UI-thread via Reanimated v4 dengan dukungan *Reduced Motion*.

---

## Panduan Build & Instalasi `.apk`

### Instalasi di HP Android
1. Salin file rilis `releases/save2safe-v1.0.0.apk` (atau hasil build terbaru) ke HP Android (via kabel USB, Google Drive, atau WhatsApp Document).
2. Ketuk file `.apk` di File Manager HP, aktifkan izin **Instal dari sumber tidak dikenal (*Install unknown apps*)** jika diminta, lalu pilih **Instal**.
3. Aplikasi berjalan **100% lokal / offline** tanpa akun maupun koneksi internet.

### Build `.apk` Rilis Lokal (Windows / macOS / Linux)
```bash
npm install
npm run typecheck
npm test
npx expo prebuild --platform android --clean
# Atur JAVA_HOME (JDK 17–25) & ANDROID_HOME, lalu jalankan Gradle:
cd android && ./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```
Alternatif cloud build via EAS (`eas.json` sudah dikonfigurasi untuk menghasilkan `.apk`):
```bash
npx eas-cli build -p android --profile production
```

---

## Dokumentasi Proyek (Single Source of Truth)
Seluruh perencanaan, spesifikasi, aturan kerja AI Agent, dan log eksekusi terdokumentasi di dalam repository ini:
- [`AGENTS.md`](./AGENTS.md) — Aturan kerja wajib & protokol anti-halusinasi.
- [`docs/PRD.md`](./docs/PRD.md) — Product Requirements Document lengkap.
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Arsitektur teknis, skema database SQLite, & desain backup `.zip`.
- [`docs/UI_DESIGN.md`](./docs/UI_DESIGN.md) — Panduan desain UI/UX & referensi visual (`docs/assets/references/`).
- [`docs/ROADMAP.md`](./docs/ROADMAP.md) — Rencana pengembangan bertahap (Fase 0 – Fase 8).
- [`docs/PROGRESS_LOG.md`](./docs/PROGRESS_LOG.md) — Jurnal kronologis setiap sesi pengerjaan.
- [`.agents/skills/README.md`](./.agents/skills/README.md) — Katalog 18 coding skills (`expo/skills`, `callstack`, `superpowers`).

---

## Status Pengembangan Saat Ini
- [x] **Fase 0**: Fondasi Dokumentasi, Anti-Halusinasi, Pemasangan Coding Skills, & Integrasi GitHub
- [x] **Fase 1**: Referensi Desain UI, FigCraft MCP & Original Design System V3 (`16 layar + 16 SVG Assets`)
- [x] **Fase 2**: Scaffolding Expo, Database SQLite & Core Financial Engine (TDD)
- [x] **Fase 3**: Komponen UI, Multi-Dompet & Input Transaksi (+ Foto Struk)
- [x] **Fase 4**: Beranda (Dashboard) & Laporan Visual Bulanan
- [x] **Fase 5**: Pos Budget Bulanan & Tagihan Rutin (+ Notifikasi Lokal)
- [x] **Fase 6**: Target Tabungan & Catatan Hutang/Piutang/Cicilan
- [x] **Fase 7**: Backup & Restore `.zip` Penuh & Pengingat Backup Berkala
- [x] **Fase 8**: Pengujian Akhir, Optimasi Performa & Build `.apk` Rilis (`v1.0.0`)
