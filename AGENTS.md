---
description: Aturan kerja wajib, sistem memori anti-halusinasi, standar coding, dan alur Git/GitHub untuk proyek save2safe.
---

# AGENTS.md — Aturan Kerja & Memori Proyek `save2safe`

Dokumen ini **selalu aktif** di setiap sesi kerja AI Agent. Patuhi seluruh aturan di bawah ini tanpa pengecualian untuk mencegah halusinasi meskipun percakapan terkena batas *context window* atau dilanjutkan di sesi baru.

---

## 1. Identitas Proyek Singkat
- **Nama Aplikasi**: `save2safe`
- **Platform**: Android Mobile App (`.apk`) — **100% Lokal / Offline Tanpa Server**
- ** Pengguna Utama**: Saudara pembuat aplikasi (gabungan keuangan pribadi & rumah tangga dalam satu sistem fleksibel yang dibedakan bebas lewat nama Dompet & Kategori).
- **Bahasa & Mata Uang**: 100% Bahasa Indonesia & Rupiah (`Rp`).
- **Tech Stack**: React Native + Expo (TypeScript), Expo Router (`src/app`), `expo-sqlite` (database lokal), `expo-file-system`, `expo-image-picker` + `expo-image-manipulator` (kompresi foto struk), `expo-notifications` (pengingat lokal).
- **Repository GitHub**: `https://github.com/tsalis-dev/save2safe`

---

## 2. Protokol Anti-Halusinasi (WAJIB di Awal Setiap Sesi / Tugas)
Sebelum mulai menulis atau mengubah kode apa pun:
1. **Cek Posisi Terakhir**: Baca `docs/ROADMAP.md` dan entri terbaru di `docs/PROGRESS_LOG.md` agar tahu persis tahap terakhir yang sudah selesai dan tahap berikutnya.
2. **Cek Spesifikasi Resmi**: Baca bagian relevan di `docs/PRD.md` dan `docs/ARCHITECTURE.md`.
   - **DILARANG MENGARANG FITUR DI LUAR PRD**: Jangan menambahkan login/server, layar kunci PIN/biometrik, sistem multi-buku kas terpisah, multi-mata uang, atau export PDF/Excel kecuali diminta secara eksplisit oleh user dan dicatat dulu ke `docs/PRD.md`.
3. **Cek Referensi Desain Sebelum Coding UI**:
   - Selalu periksa isi `docs/assets/references/` dan `docs/UI_DESIGN.md` sebelum membuat komponen/layar UI. Jika `docs/UI_DESIGN.md` masih berstatus menunggu referensi desain dari user, tanyakan/konfirmasi sebelum membangun tampilan final.

---

## 3. Aturan Teknis & Integritas Data Keuangan
1. **Penyimpanan Uang (Anti-Selisih Pembulatan)**:
   - Seluruh nominal uang di SQLite dan kalkulasi bisnis **WAJIB menggunakan bilangan bulat (`INTEGER`) dalam satuan Rupiah penuh** (contoh: `150000` untuk `Rp 150.000`). Dilarang menggunakan pecahan float untuk saldo.
2. **Atomicity (Transaksi Database Aman)**:
   - Setiap perubahan yang menyentuh saldo dompet (tambah/edit/hapus transaksi, transfer antar-dompet, cicilan hutang, alokasi tabungan) **WAJIB dibungkus dalam transaksi SQLite atomik** agar saldo dompet selalu sinkron 100%.
3. **Kompresi Foto Struk & Pembersihan File**:
   - Setiap foto struk wajib dikompresi (`max width ~1080px`, JPEG quality `~0.7`) sebelum disimpan ke storage lokal aplikasi, dan file gambarnya wajib ikut dihapus jika transaksinya dihapus.
4. **Struktur Proyek Expo & Penggunaan Skills (`.agents/skills/`)**:
   - Ikuti struktur folder `expo-project-structure` (`src/app` khusus file route, logika layar di `src/screens`, komponen reusable di `src/components`, database di `src/db`, bisnis logika di `src/services`).
   - Aktifkan skill yang relevan dari `.agents/skills/`:
     - `expo-overview`, `expo-router`, `expo-design-system`, `expo-native-ui`, `expo-ui`, `expo-animation` untuk pengembangan Expo.
     - `react-native-best-practices` & `react-native-testing` untuk kualitas & performa React Native.
     - `test-driven-development` untuk menulis unit test pada fungsi kalkulasi saldo/budget/hutang.
     - `systematic-debugging` saat menemui error & `verification-before-completion` sebelum menyatakan tugas selesai.

---

## 4. Protokol Dokumentasi & Sinkronisasi GitHub
Setiap kali menyelesaikan **1 tahap / sub-fitur** dan sudah lolos verifikasi:
1. **Update `docs/ROADMAP.md`**: Centang item yang baru selesai.
2. **Update `docs/PROGRESS_LOG.md`**: Tambahkan catatan kronologis berisi tanggal, ringkasan pekerjaan, daftar file utama yang dibuat/diubah, hasil verifikasi/test, dan rencana langkah berikutnya.
3. **Simpan Aset Visual**:
   - Gambar referensi dari user disimpan di `docs/assets/references/`.
   - Screenshot hasil perkembangan aplikasi disimpan di `docs/assets/screenshots/`.
4. **Commit & Push Rapi ke GitHub**:
   - Gunakan format **Conventional Commits** (`docs: ...`, `feat: ...`, `fix: ...`, `test: ...`, `chore: ...`).
   - Jalankan `git push origin main` setiap 1 tahap/fitur selesai dan terverifikasi.
