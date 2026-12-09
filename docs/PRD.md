# Product Requirements Document (PRD) — `save2safe`

- **Nama Aplikasi**: `save2safe`
- **Versi Dokumen**: `1.0` (Hasil sesi desain `/grill-me` pada 10 Desember 2026)
- **Target Platform**: Android (`.apk`) — 100% Lokal / Offline
- **Bahasa & Mata Uang**: Bahasa Indonesia (`id-ID`) & Rupiah (`Rp` / `IDR`)

---

## 1. Latar Belakang & Tujuan Produk
`save2safe` dibuat khusus untuk saudara pembuat aplikasi sebagai alat bantu mengatur **keuangan pribadi harian/bulanan sekaligus keuangan rumah tangga/keluarga** secara praktis langsung dari HP Android.

Karena digunakan secara personal tanpa kebutuhan sinkronisasi lintas banyak perangkat secara real-time, aplikasi dirancang **100% berjalan lokal tanpa server dan tanpa internet**:
- Privasi data keuangan keluarga 100% tersimpan di HP sendiri.
- Instan dan responsif kapan saja (saat belanja di pasar, minimarket, atau di rumah tanpa sinyal).
- Bebas biaya server bulanan selamanya.
- Aman dari risiko ganti HP/HP rusak melalui fitur **Backup & Restore `.zip` penuh**.

---

## 2. Prinsip Pengalaman Pengguna (UX Principles)
1. **Langsung Pakai Tanpa Hambatan**: Aplikasi langsung terbuka ke beranda tanpa layar login atau penghalang PIN agar mencatat pengeluaran kecil harian terasa sangat cepat.
2. **Gabungan Fleksibel Pribadi & Rumah Tangga**: Tidak ada pemisahan multi-buku kas yang rumit. Pemisahan antara uang pribadi dan uang rumah tangga dilakukan secara alami dan bebas melalui **nama Dompet** (misal: *BCA Gaji*, *Dompet Dapur*, *GoPay*) dan **nama Kategori** (misal: *Belanja Sembako*, *Listrik & Air*, *Jajan Pribadi*).
3. **Input Cepat Anti-Ribet**: Dilengkapi **keypad kalkulator bawaan** pada layar input nominal sehingga pengguna bisa langsung menjumlahkan belanjaan (contoh: `15.000 + 22.500 + 8.000`) tanpa keluar membuka aplikasi kalkulator.

---

## 3. Spesifikasi Fitur Inti

### Modul 1: Multi-Dompet & Saldo (Wallets)
- Membuat, mengubah, mengarsipkan, dan mengurutkan dompet tanpa batas (Tunai, Rekening Bank, E-Wallet, Rekening Tabungan).
- Setiap dompet memiliki nama, tipe, warna/ikon, dan saldo terkini yang selalu akurat.
- Fitur **Penyesuaian Saldo (Balance Adjustment)** jika saldo fisik di dompet selisih dengan catatan, yang otomatis mencatat transaksi penyesuaian agar riwayat tetap jelas.
- Menampilkan **Total Saldo Gabungan** di beranda (dengan opsi memilih apakah dompet tertentu dihitung ke total saldo aktif atau tidak, misalnya dompet tabungan terkunci).

### Modul 2: Pencatatan Transaksi & Transfer Antar-Dompet
- **3 Jenis Transaksi Utama**:
  1. **Pengeluaran (Expense)** — memotong saldo dompet asal.
  2. **Pemasukan (Income)** — menambah saldo dompet tujuan.
  3. **Transfer Antar-Dompet (Transfer)** — memindahkan saldo dari dompet asal ke dompet tujuan (tidak dihitung sebagai pengeluaran/pemasukan bulanan, dengan kolom opsional **Biaya Admin Transfer** yang tercatat sebagai pengeluaran).
- Atribut transaksi: Nominal (`Rp`), Tanggal & Jam, Dompet, Kategori, Catatan teks opsional, dan Lampiran Foto Struk opsional.
- Pencarian transaksi berdasarkan kata kunci catatan/kategori serta filter per dompet, kategori, dan rentang tanggal.

### Modul 3: Lampiran Foto Struk / Nota Belanja
- Pengguna dapat melampirkan foto struk/nota dari **Kamera langsung** atau **Galeri HP** saat mencatat/mengedit transaksi.
- **Kompresi Otomatis**: Gambar otomatis di-resize & dikompresi sebelum disimpan ke folder lokal aplikasi agar hemat memori HP dan menjaga ukuran file backup tetap ringan.
- Preview foto layar penuh (zoom) pada detail transaksi, serta penghapusan file gambar otomatis apabila lampiran atau transaksi dihapus.

### Modul 4: Manajemen Kategori & Siklus Bulanan
- Kategori bawaan siap pakai untuk kebutuhan pribadi & rumah tangga Indonesia (Belanja Dapur, Makan & Minum, Listrik/Air/Internet, Transport/Bensin, Anak/Keluarga, Kesehatan, Tagihan/Cicilan, Gaji, Bonus, dll.) yang dapat ditambah, diubah nama/ikon/warnanya, atau diarsipkan.
- **Pengaturan Tanggal Awal Siklus Bulanan**: Default tanggal `1`, namun dapat diatur bebas (misal tanggal `25` atau `28` mengikuti jadwal gajian) sehingga perhitungan laporan bulanan dan reset budget mengikuti siklus gajian sebenarnya.

### Modul 5: Pos Budget Bulanan
- Menetapkan batas anggaran bulanan per kategori pengeluaran (contoh: *Belanja Dapur Rp 2.500.000/bulan*, *Jajan Rp 500.000/bulan*).
- Menampilkan total anggaran vs total terpakai, persentase pemakaian, dan sisa anggaran.
- Indikator warna visual yang jelas:
  - **Aman** (`< 75%`)
  - **Waspada / Hampir Habis** (`75% – 99%`)
  - **Melebihi Budget** (`>= 100%`)

### Modul 6: Tagihan & Transaksi Rutin (Recurring Bills & Income)
- Mendukung jadwal berulang: Harian, Mingguan, Bulanan (tanggal tertentu), atau Tahunan.
- Cocok untuk tagihan listrik, air, WiFi/internet, iuran lingkungan/arisan, hingga pemasukan gaji rutin.
- **Mekanisme Pemrosesan Fleksibel (Per Item)**:
  1. **Mode Konfirmasi + Notifikasi Lokal (Default)**: Muncul notifikasi pengingat lokal di HP saat jatuh tempo serta kartu *"Tagihan Jatuh Tempo"* di Beranda. Pengguna cukup menekan **Konfirmasi 1-Klik** (dan bisa menyesuaikan angka nominal terlebih dahulu bila tagihan bulan ini berubah) sebelum saldo dompet dipotong/ditambah.
  2. **Mode Catat Otomatis**: Jika diaktifkan pada item yang nominalnya selalu pasti tetap, sistem otomatis mencatat transaksi dan memperbarui saldo saat memasuki tanggal jatuh tempo.

### Modul 7: Target Tabungan & Dana Darurat (Savings Goals)
- Membuat target tabungan (contoh: *Dana Darurat Keluarga*, *Kurban / Lebaran*, *Pendidikan Anak*, *Beli Perabot*) dengan nominal target, tanggal target opsional, dan ikon/warna.
- Mencatat **Setoran Tabungan** (bisa terhubung memindahkan/mengalokasikan dana dari dompet tertentu) maupun **Penarikan Tabungan**, lengkap dengan persentase progres dan estimasi kekurangan dana.

### Modul 8: Catatan Hutang, Piutang & Cicilan
- **2 Kategori Catatan**:
  - **Hutang / Cicilan Saya**: Uang yang kita pinjam atau kewajiban cicilan yang harus dibayar.
  - **Piutang**: Uang kita yang dipinjam oleh orang lain.
- Informasi catatan: Nama orang/pihak, total nominal awal, sisa belum lunas, catatan, tanggal pinjam, tanggal jatuh tempo (+ pengingat notifikasi lokal).
- **Riwayat Pembayaran Bertahap (Cicilan)**: Bisa dibayar sebagian berkali-kali hingga status berubah menjadi **Lunas**, dan setiap pencatatan pinjaman/pembayaran terhubung dengan dompet yang dipilih agar saldo dompet tetap akurat.

### Modul 9: Laporan Visual & Backup/Restore `.zip` Penuh
- **Laporan Visual di Dalam Aplikasi**:
  - Ringkasan Pemasukan vs Pengeluaran vs Selisih Bersih per siklus bulan.
  - Grafik proporsi pengeluaran per kategori (terbesar ke terkecil).
  - Grafik perbandingan arus kas antar-bulan.
- **Backup & Restore `.zip` Penuh**:
  - **1-Klik Buat Backup**: Mengemas seluruh database SQLite + seluruh file foto struk + metadata versi aplikasi ke dalam satu file `save2safe-backup-YYYY-MM-DD.zip`, lalu membuka menu Share Android (bisa langsung disimpan ke Google Drive, kirim ke chat sendiri di WhatsApp, atau simpan ke folder Download).
  - **Restore Aman**: Memilih file `.zip` backup, memvalidasi keutuhan file database & versi skema terlebih dahulu sebelum menggantikan data lokal agar tidak merusak data bila file korup.
  - **Pengingat Backup Berkala**: Banner pengingat ramah di beranda apabila pengguna belum melakukan backup dalam periode tertentu (misal > 7 atau 14 hari, bisa diatur/ditutup).

---

## 4. Batasan Ruang Lingkup (Out of Scope v1)
Agar aplikasi tetap fokus, ringan, dan sesuai kebutuhan saudara pengguna:
- **Tidak ada** backend server, akun cloud, atau login email.
- **Tidak ada** layar pengunci PIN / Sidik Jari saat membuka aplikasi.
- **Tidak ada** sistem Multi-Buku Kas / Multi-Workspace terpisah.
- **Tidak ada** fitur multi-mata uang asing atau multi-bahasa.
- **Tidak ada** fitur export dokumen PDF atau Excel/CSV.
