# Panduan Desain UI/UX (Design System V3 — Original Signature) — `save2safe`

- **Status Saat Ini**: `DESAIN ORISINAL V3.3 FINAL (LOGO MONOKROM SILVER + WORDMARK SAVE2SAFE + 17 LAYAR + SVG KIT) SELESAI`
- **File Master Desain**: [`docs/design/save2safe.figcraft`](./design/save2safe.figcraft)
- **Aset Brand Resmi (Monochrome Silver `#FFFFFF` + `#94A3B8` di atas `#111315` & Wordmark `SAVE 2 SAFE`)**:
  - Logo Mark SVG: [`docs/assets/brand/save2safe-icon.svg`](./assets/brand/save2safe-icon.svg)
  - App Icon Android 1024×1024: [`docs/assets/brand/save2safe-icon-1024.png`](./assets/brand/save2safe-icon-1024.png)
  - Outlined Vector Wordmark `SAVE 2 SAFE` SVG: [`docs/assets/brand/save2safe-wordmark.svg`](./assets/brand/save2safe-wordmark.svg)
  - Preview Splash Screen & Beranda: [`docs/assets/screenshots/design-v3-splash-and-home.png`](./assets/screenshots/design-v3-splash-and-home.png)
- **Referensi Inspirasi Awal**: [`docs/assets/references/Acuan Design.jpg`](./assets/references/Acuan%20Design.jpg) *(telah diinovasi penuh menjadi identitas visual orisinal `save2safe`)*

---

## 1. Lembar Preview Desain Lengkap V3 (Seluruh 16 Halaman Aplikasi)
- **Brand System & 16 Custom SVG Vector Assets**: [`design-v3-00-brand-assets.png`](./assets/screenshots/design-v3-00-brand-assets.png)
- **Baris 1 — Beranda, Dompet & Transaksi (`01`–`05`)**: [`design-v3-row1-core.png`](./assets/screenshots/design-v3-row1-core.png)
  1. `01 - Beranda (Home)` *(Brand Shield Logo + Hero Arus Kas + 2x2 Safe Vault Cards + Split Thumb Dock)*
  2. `02 - Semua Dompet`
  3. `03 - Detail Dompet`
  4. `04 - Riwayat Transaksi`
  5. `05 - Detail Transaksi & Struk`
- **Baris 2 — Input, Transfer, Safe Meter & Budget (`06`–`10`)**: [`design-v3-row2-input-analytics.png`](./assets/screenshots/design-v3-row2-input-analytics.png)
  6. `06 - Catat Transaksi (+ Kalkulator)`
  7. `07 - Transfer Antar-Dompet`
  8. `08 - Tambah / Edit Dompet` *(Live Safe Vault Card Preview)*
  9. `09 - Analisis & Safe Meter` *(Widget Safe Meter Skor Kesehatan Keuangan + Grafik 6 Bulan)*
  10. `10 - Pos Budget Bulanan`
- **Baris 3 — Rencana, Tabungan, Hutang & Pengaturan (`11`–`16`)**: [`design-v3-row3-plan-settings.png`](./assets/screenshots/design-v3-row3-plan-settings.png)
  11. `11 - Tagihan & Transaksi Rutin`
  12. `12 - Tambah Tagihan Rutin`
  13. `13 - Target Tabungan (Safe Vault)`
  14. `14 - Hutang, Piutang & Cicilan`
  15. `15 - Detail Hutang & Pelunasan`
  16. `16 - Pengaturan, Kategori & Backup .zip`

---

## 2. 5 Pilar Inovasi Orisinal `save2safe` (V3.1 Final)
1. **Identitas Merek *Charcoal & Indigo* di Atas Kanvas *Warm Alabaster***:
   - Warna utama brand & CTA: **Charcoal Primary (`#111315`)** + **Indigo Accent (`#7C5CFA`)** (tidak menggunakan Safe Emerald sebagai warna brand dominan; Emerald `#12A569` dipakai khusus untuk pemasukan, tabungan, & status aman).
   - Latar belakang utama layar: **Warm Alabaster (`#F6F7F9`)**, membuat seluruh kartu putih bersih (`#FFFFFF`) melayang dengan kedalaman alami tanpa garis border berlebihan.
2. **Safe Vault Card (Pengganti *Stacked Pocket*)**:
   - Kartu dompet & target tabungan berbentuk solid penuh (`borderRadius: 22–24px`) dengan **motif cincin konsentris brankas transparan** di sudut kanan atas, badge ikon SVG kiri atas, dan **mini pill arus bulanan** (`-420rb`, `+8,5jt`, `+500rb`) di sudut kanan atas.
3. **Split Floating Dock dengan Tombol Bulat `+` Terpisah (Ergonomis Jempol Kanan)**:
   - Navigasi bawah terpisah menjadi **kapsul 4 tab Charcoal (`#111315`)** di kiri + **tombol bulat solid Charcoal (`#111315`, `62×62`) berisi ikon `+` putih polos (tanpa label teks)** terpisah di kanan bawah untuk kenyamanan jempol kanan.
4. **Hero Beranda dengan Mini Pill Arus Kas**:
   - Kartu utama Beranda langsung menampilkan `Total Saldo Aktif` beserta 2 pill solid perbandingan siklus berjalan (`↗ Masuk` & `↘ Keluar`) agar kondisi surplus/defisit terbaca dalam 1 detik.
5. **Widget `Safe Meter` (Skor Kesehatan Keuangan)**:
   - Kartu solid Charcoal (`#111315`) di layar Analisis yang menampilkan skor kesehatan bulanan serta bar rasio persentase pemasukan yang tersimpan vs terpakai.

---

## 3. Aturan Ketat Implementasi Kode UI (Wajib Dipatuhi di Fase 3+)
1. **Tanpa DOT Polos**: Seluruh ikon kategori, transaksi, dompet, chip, dan menu wajib menggunakan **aset vektor SVG custom** (diekspor dari `00 - save2safe Brand System & SVG Asset Kit (V3)` ke `assets/icons/`).
2. **Tanpa Efek Neon & Tanpa Colored Outline**:
   - Container sorotan, ringkasan, banner, chip aktif, dan kartu aksi **WAJIB menggunakan warna solid penuh** (`#111315`, `#7C5CFA`, `#248AF0`, `#12A569`, `#EE731E`, `#D64557`, `#C98212`) dengan teks & ikon SVG putih kontras tinggi, **borderless (`borderWidth: 0`)**.
   - Kartu daftar/form reguler menggunakan `#FFFFFF` polos di atas latar `#F6F7F9`.

### Palet Warna Resmi V3.1
| Token | Hex Utama | Penggunaan |
| :--- | :--- | :--- |
| `charcoalPrimary` | `#111315` | Brand utama `save2safe`, Split Dock, tombol bulat `+`, Primary CTA, `Safe Meter` |
| `indigoAccent` | `#7C5CFA` | Dompet Utama, Belanja Dapur, grafik detail, Backup `.zip`, aksen progres |
| `warmAlabaster` | `#F6F7F9` | Latar kanvas utama seluruh layar |
| `surfaceWhite` | `#FFFFFF` | Kartu konten reguler, tombol keypad, form input, tombol header |
| `oceanBlue` | `#248AF0` | Dompet Bank, Transportasi, WiFi, Info Transfer |
| `forestEmerald` | `#12A569` | Pemasukan, E-Wallet, Dana Darurat, Foto Struk Aktif, Status Aman |
| `warmTerracotta` | `#EE731E` | Pengeluaran, Tagihan Jatuh Tempo, Hutang/Cicilan, Dana Terpisah |
| `coralRose` | `#D64557` | Badge Notifikasi, Overbudget, Aksi Hapus |
| `warmOchre` | `#C98212` | Listrik/PLN, status budget Waspada |
| `textMuted` | `#64748B` | Teks label sekunder, tanggal, sub-informasi |


---

## 4. Mode Gelap (Dark Mode V3.3 — Disetujui User)
Mendukung 3 mode tampilan yang tersimpan lokal di `app_settings` (`theme_mode`: `'system'` / `'light'` / `'dark'`), dengan `userInterfaceStyle: "automatic"` pada `app.json`:
- **Kanvas Utama (`warmAlabaster`)**: Obsidian Deep `#0B0D10`
- **Kartu & Input Reguler (`surfaceWhite`)**: Elevated Obsidian `#161A20` (tanpa outline neon)
- **Hero Gelap & Dock (`charcoalPrimary` / `dockBg`)**: Slate Obsidian `#1E242E` / `#1B2028`
- **Primary CTA & Active Pill (`ctaBg` / `dockActivePill` / `dockAddBg`)**: Pure Light `#F8FAFC` dengan teks/ikon `#111315` untuk kontras maksimal
- **Container Sorotan Solid**: Indigo `#7C5CFA`, Ocean `#248AF0`, Emerald `#12A569`, Terracotta `#EE731E`, Coral Rose `#D64557` tetap solid borderless dengan teks & ikon SVG putih.
