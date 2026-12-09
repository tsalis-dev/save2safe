# Panduan Desain UI/UX (Design System) — `save2safe`

- **Status Saat Ini**: `DESAIN V1 SELESAI DI FIGCRAFT — MENUNGGU REVIEW / REVISI USER`
- **File Desain Utama**: [`docs/design/save2safe.figcraft`](./design/save2safe.figcraft)
- **Preview Render 2x**:
  - [`docs/assets/screenshots/design-v1-screens-1-3.png`](./assets/screenshots/design-v1-screens-1-3.png) (`Beranda`, `Detail Dompet`, `Analisis & Budget`)
  - [`docs/assets/screenshots/design-v1-screens-4-5.png`](./assets/screenshots/design-v1-screens-4-5.png) (`Catat Transaksi + Kalkulator`, `Rencana Keuangan`)
- **File Referensi Utama**: [`docs/assets/references/Acuan Design.jpg`](./assets/references/Acuan%20Design.jpg)
- **Tool Desain Kanvas**: **FigCraft** (terintegrasi via **FigCraft MCP Server** -> diekspor ke Design Tokens & aset SVG/PNG untuk React Native + Expo)

---

## 1. Bedah Visual `Acuan Design.jpg` (DNA Desain `save2safe`)

Berdasarkan gambar referensi yang dipilih user (disukai pada bagian **tata letak, bentuk container, pemilihan warna, dan gaya aset**), berikut adalah aturan visual utama untuk `save2safe`:

### 1.1. Palet Warna (Color Tokens)
- **Background & Surface**:
  - `bgPrimary`: `#FFFFFF` (Latar utama layar yang bersih, terang, dan lapang)
  - `bgSecondary / pillSurface`: `#F3F4F6` (Surface untuk tombol kapsul aksi cepat, search bar, dan lingkaran tombol header)
  - `cardBorder`: `#ECEEF2` (Garis tepi halus untuk kartu statistik putih)
  - `bannerWarm`: `#FDF8EE` (Surface krem lembut untuk banner informasi/pengingat tagihan & backup)
- **Teks & Kontras Tinggi**:
  - `textPrimary`: `#111315` / `#0F172A` (Hitam pekat untuk angka nominal Rupiah utama dan judul bagian)
  - `textSecondary`: `#71717A` / `#8E95A2` (Abu-abu lembut untuk label *"Total Saldo"*, tanggal transaksi, dan sub-info dompet)
  - `surfaceDark`: `#111315` (Hitam solid untuk **Floating Bottom Nav Kapsul**, tombol aksi bawah, dan tooltip grafik)
- **4 Warna Aksen Container Utama (Vibrant & Harmonis)**:
  1. **Violet / Ungu**: Card `#8B5CF6` | Pocket/Tab Belakang `#7C3AED` | Soft Tint `#F3E8FF`
  2. **Sky Blue / Biru Cerah**: Card `#2294F2` | Pocket/Tab Belakang `#0284C7` | Soft Tint `#E0F2FE`
  3. **Emerald / Hijau**: Card `#05B169` | Pocket/Tab Belakang `#047857` | Soft Tint `#D1FAE5`
  4. **Tangerine / Oranye**: Card `#F97316` | Pocket/Tab Belakang `#C2410C` | Soft Tint `#FFEDD5`
  *(Catatan: Dapat diperluas dengan aksen Rose/Coral `#F43F5E` & Teal `#14B8A6` dengan saturasi setara untuk kategori/dompet tambahan).*

### 1.2. Ciri Khas Container & Komponen
1. **Stacked Pocket / Folder Cards (Grid 2x2 di Beranda)**:
   - Container kartu berwarna yang memiliki **layer lipatan/bingkai belakang senada** dengan celah putih melengkung di bagian atas (memberikan efek visual seperti kartu yang terselip di dalam saku dompet), `borderRadius: 22px`.
   - Di pojok kiri atas kartu terdapat badge kotak transparan (`rgba(255, 255, 255, 0.22)`, `borderRadius: 10px`) berisi ikon putih, diikuti nama pos/dompet dan angka nominal putih tebal di bagian bawah.
2. **Quick Action Capsules**:
   - Deretan 4 tombol kapsul abu-abu muda (`#F3F4F6`, `borderRadius: 999px`, tinggi `~46px`) tepat di bawah Total Saldo dengan label teks singkat di bawah tiap kapsul.
3. **Floating Pill Navigation Bar**:
   - Navigasi bawah melayang berbentuk kapsul hitam (`#111315`, `borderRadius: 999px`) dengan **tombol tengah `+` berbentuk kapsul putih lebar (`#FFFFFF`)** sebagai pusat aksi cepat mencatat transaksi.
4. **Segmented Multi-Color Spending Bar & 2x2 Outlined Cards**:
   - Untuk halaman Analisis Pengeluaran & Budget: bar horizontal yang terbagi menjadi beberapa kapsul warna proporsional sesuai porsi kategori, diikuti grid 2x2 kartu putih ber-border tipis (`#ECEEF2`, `borderRadius: 18px`).
5. **Gaya Aset & Ikon**:
   - Ilustrasi mini kartu/dompet bergaya soft-vector di halaman detail dompet.
   - Ikon kategori & transaksi di dalam lingkaran abu-abu lembut (`#F6F7F9`) dengan aset visual berwarna yang ramah dan mudah dikenali sekilas.
   - Tombol bulat ikon mata (`sembunyikan/tampilkan saldo`) di sebelah kanan nominal saldo utama.

---

## 2. Alur Kerja Desain FigCraft MCP -> Kode Expo
1. **Pembuatan & Iterasi Desain di FigCraft**:
   - Menggunakan **FigCraft MCP Server** (`figcraft-cli mcp`) untuk membangun seluruh layar `save2safe` di dalam file `docs/design/save2safe.figcraft` mengacu pada `Acuan Design.jpg`.
   - Revisi tata letak, warna, maupun komponen dilakukan langsung di kanvas FigCraft.
2. **Translasi ke React Native + Expo**:
   - Membaca struktur Auto-Layout, warna, tipografi, dan ukuran langsung dari node FigCraft MCP menjadi `src/theme.ts` dan komponen React Native modular (`Flexbox` + `StyleSheet`).
   - Mengekspor aset vektor/ilustrasi custom dari FigCraft ke format `.svg` / `.png (@2x/@3x)` langsung ke folder `assets/` aplikasi.
