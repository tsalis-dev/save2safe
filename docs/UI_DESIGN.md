# Panduan Desain UI/UX (Design System V3 — Original Signature) — `save2safe`

- **Status Saat Ini**: `DESAIN ORISINAL V3 LENGKAP (16 LAYAR + BRAND & SVG ASSET KIT) SELESAI DI FIGCRAFT`
- **File Master Desain**: [`docs/design/save2safe.figcraft`](./design/save2safe.figcraft)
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

## 2. 5 Pilar Inovasi Orisinal `save2safe` (V3)
1. **Identitas Merek *Safe Emerald* & Kanvas *Warm Alabaster***:
   - Warna merek utama: **Safe Emerald (`#0E8F63`)** & **Slate Charcoal (`#141A21`)**.
   - Latar belakang utama layar: **Warm Alabaster (`#F6F7F9`)**, membuat seluruh kartu putih bersih (`#FFFFFF`) melayang dengan kedalaman alami tanpa perlu banyak garis border.
2. **Safe Vault Card (Pengganti *Stacked Pocket*)**:
   - Kartu dompet & target tabungan berbentuk solid penuh (`borderRadius: 22–24px`) dengan **motif cincin konsentris brankas transparan** di sudut kanan atas, badge ikon SVG kiri atas, dan **mini pill arus bulanan** (`-420rb`, `+8,5jt`, `+500rb`) di sudut kanan atas.
3. **Split Floating Dock (Ergonomis Jempol Kanan)**:
   - Navigasi bawah terpisah menjadi **kapsul 4 tab Slate Charcoal (`#141A21`)** di kiri + **tombol solid Safe Emerald (`#0E8F63`) `+ Catat`** terpisah di kanan bawah untuk kenyamanan operasional satu tangan (*one-handed thumb zone*).
4. **Hero Beranda dengan Mini Pill Arus Kas**:
   - Kartu utama Beranda langsung menampilkan `Total Saldo Aktif` beserta 2 pill solid perbandingan siklus berjalan (`↗ Masuk` & `↘ Keluar`) agar kondisi surplus/defisit terbaca dalam 1 detik.
5. **Widget `Safe Meter` (Skor Kesehatan Keuangan)**:
   - Kartu solid Safe Emerald di layar Analisis yang menampilkan skor kesehatan bulanan serta rasio persentase pemasukan yang berhasil disimpan vs terpakai.

---

## 3. Aturan Ketat Implementasi Kode UI (Wajib Dipatuhi di Fase 3+)
1. **Tanpa DOT Polos**: Seluruh ikon kategori, transaksi, dompet, chip, dan menu wajib menggunakan **aset vektor SVG custom** (diekspor dari `00 - save2safe Brand System & SVG Asset Kit (V3)` ke `assets/icons/`).
2. **Tanpa Efek Neon & Tanpa Colored Outline**:
   - Container sorotan, ringkasan, banner, chip aktif, dan kartu aksi **WAJIB menggunakan warna solid penuh** (`#0E8F63`, `#141A21`, `#1E7CE8`, `#5B5CE6`, `#E66A22`, `#D64557`, `#C98212`) dengan teks & ikon SVG putih kontras tinggi, **borderless (`borderWidth: 0`)**.
   - Kartu daftar/form reguler menggunakan `#FFFFFF` polos di atas latar `#F6F7F9`.

### Palet Warna Resmi V3
| Token | Hex Utama | Penggunaan |
| :--- | :--- | :--- |
| `brandEmerald` | `#0E8F63` | Brand utama `save2safe`, tombol `+ Catat`, Pemasukan, `Safe Meter`, Dana Darurat |
| `slateCharcoal` | `#141A21` | Teks utama, Split Dock kiri, kartu ringkasan gelap, tab aktif |
| `warmAlabaster` | `#F6F7F9` | Latar kanvas utama seluruh layar |
| `surfaceWhite` | `#FFFFFF` | Kartu konten reguler, tombol keypad, form input |
| `cobaltBlue` | `#1E7CE8` | Dompet Bank, Transportasi, WiFi, Info Transfer |
| `deepIndigo` | `#5B5CE6` | Belanja Dapur, E-Wallet, Kartu Backup `.zip`, Tip Siklus |
| `warmTerracotta` | `#E66A22` | Pengeluaran, Tagihan Jatuh Tempo, Hutang/Cicilan, Dana Terpisah |
| `coralRose` | `#D64557` | Badge Notifikasi, Overbudget, Aksi Hapus |
| `warmOchre` | `#C98212` | Listrik/PLN, status budget Waspada |
| `textMuted` | `#64748B` | Teks label sekunder, tanggal, sub-informasi |
