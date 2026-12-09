# Panduan Desain UI/UX (Design System) — `save2safe`

- **Status Saat Ini**: `DESAIN LENGKAP V2 (16 LAYAR + SVG ASSET KIT) SELESAI DI FIGCRAFT — MENUNGGU REVIEW USER`
- **File Desain Utama**: [`docs/design/save2safe.figcraft`](./design/save2safe.figcraft)
- **File Referensi Utama**: [`docs/assets/references/Acuan Design.jpg`](./assets/references/Acuan%20Design.jpg)
- **Tool Desain Kanvas**: **FigCraft (`v0.20.0`)** via **FigCraft MCP Server** -> diekspor langsung ke Design Tokens & aset `.svg` untuk React Native + Expo.

---

## 1. Lembar Preview Desain Lengkap V2 (Seluruh Halaman Aplikasi)
- **Design System & 16 Custom SVG Vector Assets**: [`design-v2-00-assets.png`](./assets/screenshots/design-v2-00-assets.png)
- **Baris 1 — Beranda, Dompet & Transaksi (`01`–`05`)**: [`design-v2-row1-core.png`](./assets/screenshots/design-v2-row1-core.png)
  1. `01 - Beranda (Home)`
  2. `02 - Semua Dompet`
  3. `03 - Detail Dompet`
  4. `04 - Riwayat Transaksi`
  5. `05 - Detail Transaksi & Struk`
- **Baris 2 — Input, Transfer, Analisis & Budget (`06`–`10`)**: [`design-v2-row2-input-analytics.png`](./assets/screenshots/design-v2-row2-input-analytics.png)
  6. `06 - Catat Transaksi (+ Kalkulator)`
  7. `07 - Transfer Antar-Dompet`
  8. `08 - Tambah / Edit Dompet`
  9. `09 - Analisis Arus Kas`
  10. `10 - Pos Budget Bulanan`
- **Baris 3 — Rencana Keuangan, Hutang & Pengaturan (`11`–`16`)**: [`design-v2-row3-plan-settings.png`](./assets/screenshots/design-v2-row3-plan-settings.png)
  11. `11 - Tagihan & Transaksi Rutin`
  12. `12 - Tambah Tagihan Rutin`
  13. `13 - Target Tabungan & Dana Darurat`
  14. `14 - Hutang, Piutang & Cicilan`
  15. `15 - Detail Hutang & Pelunasan`
  16. `16 - Pengaturan, Kategori & Backup .zip`

---

## 2. Aturan Desain V2 (Hasil Revisi User)
1. **Tanpa DOT Polos**: Dilarang menggunakan lingkaran/titik warna polos sebagai ikon kategori, transaksi, dompet, atau chip. Seluruh ikon wajib menggunakan **aset vektor SVG custom** (`16+` ikon sudah didefinisikan pada papan `00 - Design System & Custom SVG Assets` di `save2safe.figcraft`).
2. **Tanpa Efek Neon & Container Solid Tegas**:
   - Palet warna menggunakan warna fintech solid yang matang, bersih, kontras tinggi, dan ramah mata dengan bayangan (*drop shadow*) netral lembut (`#0F172A12`), tanpa warna magenta/neon menyala atau *colored glow*.
   - **Aturan Container (Wajib)**:
     - **Kartu Sorotan / Ringkasan / Aksi / Banner** (Tagihan Jatuh Tempo, Ringkasan Saldo/Arus Kas/Hutang, Banner Info/Tip, Kartu Backup `.zip`, Chip Foto Struk Aktif) **WAJIB menggunakan warna solid penuh** (`#111315`, `#7C5CFA`, `#248AF0`, `#12A569`, `#EE731E`, `#D9485B`) dengan teks & ikon SVG putih kontras tinggi, **tanpa garis tepi berwarna (*borderless*, `borderWidth: 0`)** dan tanpa warna pastel pucat.
     - **Kartu Daftar & Form Reguler** menggunakan putih bersih (`#FFFFFF`) dengan garis tepi abu-abu netral tipis (`#ECEEF2`), sedangkan kolom input/search bar menggunakan abu-abu lembut (`#F3F4F6`).

### Palet Warna Resmi V2 (Non-Neon)
| Token | Utama | Gelap / Pocket Back | Soft Surface Tint | Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Indigo Accent** | `#7C5CFA` | `#6342E8` | `#F2EEFF` | Dompet Utama, Belanja Dapur, Aksi Kalkulator |
| **Ocean Blue** | `#248AF0` | `#146ECA` | `#EBF5FF` | Bank, Transportasi, WiFi, Info Transfer |
| **Forest Emerald** | `#12A569` | `#0C8252` | `#E9F8F1` | E-Wallet, Pemasukan, Dana Darurat, Status Aman |
| **Warm Terracotta** | `#EE731E` | `#C9570D` | `#FFF2E8` | Tabungan Terpisah, Makan/Jajan, Cicilan |
| **Alert Coral Rose** | `#D9485B` | `#BE123C` | `#FFF1F2` | Badge Notifikasi, Overbudget, Aksi Hapus |
| **Warm Amber Tip** | `#B45309` | `#D97706` | `#FDF8EE` | Banner Pengingat Tagihan & Backup `.zip` |
| **Charcoal Primary** | `#111315` | `#0F172A` | `#F3F4F6` | Teks Nominal Utama, Floating Bottom Nav, Primary CTA |
| **Canvas & Border** | `#FFFFFF` | `#6B7280` | `#ECEEF2` | Latar Bersih, Teks Sekunder, Border Kartu |

---

## 3. Ciri Khas Komponen Utama
- **Stacked Pocket / Folder Cards**: Kartu dompet & target tabungan dengan layer belakang lebih gelap + celah kartu putih melengkung di atasnya (`borderRadius: 24px` luar / `22px` depan).
- **Floating Pill Bottom Navigation Bar**: Navigasi kapsul hitam (`#111315`, `borderRadius: 32px`) dengan tombol tengah **`+` kapsul putih lebar (`#FFFFFF`)**.
- **Segmented Multi-Color Spending Bar**: Bar proporsi horizontal per warna kategori + kartu budget ber-border tipis (`#ECEEF2`).
- **Custom SVG Vector Icons**: Seluruh ikon di `00 - Design System & Custom SVG Assets` siap diekspor langsung ke `assets/icons/*.svg` lewat `figcraft:export` saat implementasi kode di Fase 3.
