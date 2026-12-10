# Roadmap & Master Plan — `save2safe`

Dokumen ini adalah checklist utama urutan pengerjaan proyek `save2safe`. Setiap kali satu tahap selesai dan lolos verifikasi, statusnya wajib diperbarui di sini dan dicatat ke `docs/PROGRESS_LOG.md`.

---

## Ringkasan Fase Pengembangan

### Fase 0 — Fondasi Dokumentasi, Anti-Halusinasi, Skills & GitHub `[SELESAI]`
- [x] Sesi interview desain `/grill-me` untuk mengunci seluruh kebutuhan produk & arsitektur.
- [x] Pemasangan 18 coding skills terpilih dari `expo/skills`, `callstackincubator/agent-skills`, dan `obra/superpowers` ke `.agents/skills/`.
- [x] Penulisan aturan kerja wajib anti-halusinasi di `AGENTS.md`.
- [x] Penulisan `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/UI_DESIGN.md`, `docs/ROADMAP.md`, dan `docs/PROGRESS_LOG.md`.
- [x] Penyiapan folder aset `docs/assets/references/` (untuk referensi UI) dan `docs/assets/screenshots/`.
- [x] Inisialisasi Git lokal & sinkronisasi awal ke `https://github.com/tsalis-dev/save2safe`.

### Fase 1 — Referensi Desain UI, FigCraft MCP & Original Design System V3 `[SELESAI — SIAP FASE 2]`
- [x] Menerima gambar/screenshot referensi desain UI dari user (`docs/assets/references/Acuan Design.jpg`).
- [x] Menghubungkan **FigCraft MCP (`v0.20.0`)** dan membangun desain lengkap **V3 Original Signature** seluruh **16 halaman aplikasi + 16 Custom SVG Vector Assets** di `docs/design/save2safe.figcraft`.
- [x] Menerapkan seluruh 5 inovasi orisinal (*Safe Emerald + Warm Alabaster*, *Safe Vault Cards*, *Split Floating Dock*, *Hero Arus Kas*, & *Widget `Safe Meter`*) dengan container solid penuh, tanpa dot polos, tanpa efek neon, dan tanpa colored outline.
- [x] Verifikasi visual seluruh 16 layar + ekspor lembar preview V3 ke `docs/assets/screenshots/`.

### Fase 2 — Scaffolding Expo, Database SQLite & Core Financial Engine (TDD) `[SELESAI — SIAP FASE 3]`
- [x] Inisialisasi proyek Expo (TypeScript + Expo Router) sesuai struktur `src/`.
- [x] Implementasi koneksi `expo-sqlite`, sistem migrasi skema v1, dan data kategori awal Bahasa Indonesia.
- [x] Implementasi `ledger-service` (operasi atomik Pemasukan, Pengeluaran, Transfer Antar-Dompet, Penyesuaian Saldo) + Unit Tests (Jest).
- [x] Implementasi `utils` formatter Rupiah (`Rp 1.500.000`), kalkulator ekspresi nominal, dan kalkulasi rentang tanggal siklus bulanan fleksibel + Unit Tests.

### Fase 3 — Komponen Design System, Multi-Dompet & Input Transaksi (+ Foto Struk) `[SELESAI — SIAP FASE 4]`
- [x] Implementasi `src/theme.ts` dan komponen UI dasar sesuai `docs/UI_DESIGN.md`.
- [x] Layar & manajemen **Multi-Dompet** (tambah, ubah, penyesuaian saldo, arsip) & **Kategori**.
- [x] Layar **Input Transaksi Cepat** dengan Keypad Kalkulator bawaan & mode Transfer Antar-Dompet.
- [x] Integrasi **Lampiran Foto Struk** (kamera/galeri + kompresi gambar otomatis + preview zoom).
- [x] Layar **Riwayat Transaksi** lengkap dengan pencarian & filter.

### Fase 4 — Beranda (Dashboard) & Laporan Visual Bulanan `[SELESAI — SIAP FASE 5]`
- [x] Layar **Beranda** (Total Saldo, ringkasan dompet, arus kas siklus berjalan, transaksi terakhir, tautan cepat ke Pengaturan & Riwayat).
- [x] Layar **Laporan & Statistik Visual** (Widget `Safe Meter`, grafik arus kas 6 bulan, proporsi pengeluaran per kategori, grafik tren harian Detail Dompet, navigasi siklus bulan).
- [x] Pengaturan **Tanggal Awal Siklus Bulanan** (tanggal gajian fleksibel `1–31`).

### Fase 5 — Modul Pos Budget Bulanan & Tagihan Rutin (+ Notifikasi Lokal) `[SELESAI — SIAP FASE 6]`
- [x] Layar & logika **Pos Budget Bulanan** per kategori lengkap dengan indikator warna pemakaian (`Aman`, `Waspada`, `Overbudget`).
- [x] Layar & engine **Tagihan & Transaksi Rutin** (mode default Notifikasi Pengingat Lokal + Konfirmasi 1-klik ubah nominal di Beranda, serta opsi Catat Otomatis).

### Fase 6 — Modul Target Tabungan & Catatan Hutang/Piutang/Cicilan `[SELESAI — SIAP FASE 7]`
- [x] Layar & logika **Target Tabungan & Dana Darurat** (setoran/penarikan terhubung dompet & progress bar).
- [x] Layar & logika **Catatan Hutang, Piutang & Cicilan** (pembayaran bertahap terhubung dompet, status lunas, & pengingat jatuh tempo).

### Fase 7 — Backup & Restore `.zip` Penuh (Database + Foto Struk) `[SELESAI — SIAP FASE 8]`
- [x] Implementasi `backup-service` untuk membuat file `.zip` (`save2safe.db` + folder `receipts/` + `manifest.json`) dan membagikan via Share Sheet Android.
- [x] Implementasi fitur **Restore `.zip`** dengan validasi integritas data aman.
- [x] Banner **Pengingat Backup Berkala** di Beranda & halaman Pengaturan.

### Fase 8 — Pengujian Akhir, Optimasi Performa & Build `.apk` Rilis `[SELESAI — RILIS v1.0.0]`
- [x] Audit performa list & render mengikuti skill `react-native-best-practices` (`TransactionRow` dengan `React.memo`, virtualisasi `SectionList` di Riwayat Transaksi, penghapusan 5 paket native & gambar bawaan template yang tidak terpakai).
- [x] Uji coba skenario pemakaian nyata dari awal hingga backup/restore via full E2E integration test SQLite (`src/services/e2e-lifecycle.test.ts`, 13/13 suites, 56/56 tests lulus).
- [x] Konfigurasi nama aplikasi `save2safe`, ikon aplikasi Monochrome Silver, splash screen Light/Dark, signing keystore rilis, dan build file **`.apk` rilis** (`releases/save2safe-v1.0.0.apk`, `51.14 MB`, signed V2, `arm64-v8a` + `armeabi-v7a`) siap diinstal di HP saudara.
