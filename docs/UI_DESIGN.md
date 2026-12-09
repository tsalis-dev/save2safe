# Panduan Desain UI/UX (Design System) — `save2safe`

- **Status Saat Ini**: `MENUNGGU GAMBAR REFERENSI DARI USER`
- **Lokasi Folder Referensi**: `docs/assets/references/`

---

## 1. Alur Pengerjaan Desain UI
Sesuai kesepakatan pada sesi `/grill-me`, kita **tidak menulis kode tampilan final secara sembarangan** sebelum membedah referensi visual pilihan user:

1. User menyimpan gambar/screenshot aplikasi referensi ke dalam folder `docs/assets/references/` (atau mengirimkannya di chat untuk disimpan ke folder tersebut).
2. Agent menganalisis seluruh gambar referensi dan mendokumentasikan Design System di file ini, mencakup:
   - **Palet Warna (Color Tokens)**: Warna primer, aksen pemasukan (hijau/positif), pengeluaran (merah/negatif), peringatan budget, warna background utama, dan surface kartu.
   - **Tipografi**: Ukuran dan ketebalan angka Rupiah utama, judul kartu, label kategori, dan teks sekunder.
   - **Gaya Komponen**: Bentuk kartu dompet, radius sudut (`borderRadius`), gaya bayangan/border, ikon kategori, progress bar budget/tabungan, dan gaya grafik.
   - **Navigasi & Ergonomi Input**: Tata letak Bottom Tab Bar, tombol cepat tambah transaksi (`+`), serta layout Keypad Kalkulator Nominal.
3. Setelah `docs/UI_DESIGN.md` disetujui user, seluruh komponen di `src/theme.ts` dan `src/components/` wajib mengacu penuh pada token di dokumen ini (diaudit menggunakan skill `expo-design-system` dan `expo-native-ui`).

---

## 2. Daftar Layar Utama yang Akan Didesain
1. **Beranda (Dashboard)**: Total saldo, carousel/daftar dompet, kartu pengingat tagihan jatuh tempo & pengingat backup, ringkasan arus kas bulan ini, dan transaksi terbaru.
2. **Input Transaksi & Transfer (+ Keypad Kalkulator & Foto Struk)**: Form cepat 1 layar untuk Pengeluaran / Pemasukan / Transfer Antar-Dompet.
3. **Riwayat Transaksi & Detail Struk**: Daftar transaksi terkelompok per tanggal dengan filter, pencarian, dan modal zoom foto struk.
4. **Perencanaan (Budget, Tagihan Rutin, Tabungan, Hutang/Piutang)**: Pusat kontrol pos anggaran rumah tangga & kewajiban rutin.
5. **Laporan & Pengaturan (termasuk Backup/Restore `.zip` & Siklus Tanggal Gajian)**: Grafik visual pengeluaran dan manajemen cadangan data lokal.
