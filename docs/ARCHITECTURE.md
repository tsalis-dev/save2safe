# Arsitektur Teknis & Skema Database — `save2safe`

Dokumen ini menjadi acuan teknis tunggal dalam membangun aplikasi `save2safe` agar seluruh modul terintegrasi secara bersih, cepat, dan bebas bug perhitungan uang.

---

## 1. Tech Stack Utama
- **Framework**: Expo (React Native) + TypeScript (`strict: true`)
- **Routing & Navigasi**: `expo-router` (file-based routing di dalam `src/app/`)
- **Database Lokal**: `expo-sqlite` (SQLite terintegrasi dengan WAL mode & foreign keys aktif)
- **Manajemen File & Media**:
  - `expo-image-picker` (ambil foto struk dari kamera/galeri)
  - `expo-image-manipulator` (resize & kompresi JPEG otomatis hemat memori)
  - `expo-file-system` (kelola folder `receipts/` dan staging backup/restore)
  - `expo-sharing` & `expo-document-picker` (ekspor & pilih file backup `.zip`)
  - `fflate` (kompresi & ekstraksi `.zip` murni yang sangat cepat dan ringan untuk bundle database + foto struk)
- **Notifikasi Pengingat Lokal**: `expo-notifications` (jadwal pengingat jatuh tempo tagihan rutin, cicilan hutang, dan backup berkala)
- **Testing**: Jest + unit tests terfokus pada layer database & kalkulasi keuangan (`test-driven-development`)

---

## 2. Struktur Direktori Proyek (Mengikuti `expo-project-structure`)

```text
save2safe/
├── .agents/
│   └── skills/                   # 18 skill coding AI dari Expo, Callstack, & Superpowers
├── assets/                       # Ikon aplikasi, splash screen, aset statis
├── docs/                         # Single Source of Truth (PRD, Architecture, UI, Roadmap, Log)
│   ├── assets/
│   │   ├── references/           # Gambar referensi desain UI dari user
│   │   └── screenshots/          # Screenshot progres aplikasi
│   ├── ARCHITECTURE.md
│   ├── PRD.md
│   ├── PROGRESS_LOG.md
│   ├── ROADMAP.md
│   └── UI_DESIGN.md
├── src/
│   ├── app/                      # HANYA file route Expo Router (_layout, tabs, modals)
│   ├── components/               # Komponen UI reusable (keypad kalkulator, kartu, grafik, dll.)
│   ├── screens/                  # Isi tampilan utama tiap layar
│   ├── db/                       # Koneksi SQLite, sistem migrasi versi, seed data kategori awal
│   │   ├── client.ts
│   │   ├── migrations/
│   │   ├── repositories/         # Query terstruktur per domain
│   │   └── seed.ts
│   ├── services/                 # Bisnis logika murni & mudah di-unit-test
│   │   ├── ledger-service.ts     # Operasi atomik transaksi & sinkronisasi saldo dompet
│   │   ├── budget-service.ts     # Perhitungan siklus bulanan & persentase budget
│   │   ├── recurring-service.ts  # Cek jatuh tempo tagihan rutin & jadwal notifikasi
│   │   ├── receipt-service.ts    # Kompresi, simpan, & hapus file foto struk
│   │   └── backup-service.ts     # Pack & unpack file .zip (SQLite + foto struk)
│   ├── hooks/                    # Custom React hooks
│   ├── utils/                    # Formatter Rupiah, tanggal siklus bulanan, helper kalkulator
│   ├── constants.ts
│   └── theme.ts                  # Design tokens (diisi setelah ekstraksi referensi UI)
├── AGENTS.md                     # Aturan kerja wajib & sistem anti-halusinasi
└── README.md
```

---

## 3. Desain Skema Database SQLite (`save2safe.db`)

> **Aturan Emas**: Semua kolom nominal uang menggunakan tipe `INTEGER` (dalam satuan Rupiah bulat, misal `25000` = `Rp 25.000`). Waktu disimpan dalam format ISO-8601 string atau epoch milliseconds yang konsisten. `PRAGMA foreign_keys = ON;` wajib diaktifkan saat koneksi dibuka.

### 3.1. `app_settings`
Menyimpan pengaturan lokal pengguna:
- `key` (`TEXT PRIMARY KEY`) — contoh: `cycle_start_day` (default `'1'`), `last_backup_at`, `backup_reminder_days` (default `'7'`), `theme_mode`.
- `value` (`TEXT NOT NULL`)

### 3.2. `wallets`
- `id` (`TEXT PRIMARY KEY`) — UUID
- `name` (`TEXT NOT NULL`) — contoh: `"Tunai Dapur"`, `"BCA Gaji"`, `"GoPay"`
- `type` (`TEXT NOT NULL`) — `'cash' | 'bank' | 'ewallet' | 'savings'`
- `balance` (`INTEGER NOT NULL DEFAULT 0`) — Saldo terkini (selalu diperbarui secara atomik)
- `initial_balance` (`INTEGER NOT NULL DEFAULT 0`)
- `icon` (`TEXT NOT NULL`)
- `color` (`TEXT NOT NULL`)
- `include_in_total` (`INTEGER NOT NULL DEFAULT 1`) — `1` atau `0`
- `sort_order` (`INTEGER NOT NULL DEFAULT 0`)
- `is_archived` (`INTEGER NOT NULL DEFAULT 0`)
- `created_at` (`TEXT NOT NULL`), `updated_at` (`TEXT NOT NULL`)

### 3.3. `categories`
- `id` (`TEXT PRIMARY KEY`)
- `name` (`TEXT NOT NULL`)
- `kind` (`TEXT NOT NULL`) — `'expense' | 'income'`
- `icon` (`TEXT NOT NULL`)
- `color` (`TEXT NOT NULL`)
- `is_system` (`INTEGER NOT NULL DEFAULT 0`)
- `sort_order` (`INTEGER NOT NULL DEFAULT 0`)
- `is_archived` (`INTEGER NOT NULL DEFAULT 0`)
- `created_at` (`TEXT NOT NULL`)

### 3.4. `transactions`
Tabel pusat seluruh mutasi uang:
- `id` (`TEXT PRIMARY KEY`)
- `type` (`TEXT NOT NULL`) — `'expense' | 'income' | 'transfer' | 'adjustment'`
- `amount` (`INTEGER NOT NULL CHECK (amount >= 0)`)
- `transfer_fee` (`INTEGER NOT NULL DEFAULT 0`) — khusus jika transfer antar-dompet dikenakan biaya admin
- `wallet_id` (`TEXT NOT NULL REFERENCES wallets(id)`) — dompet asal / utama
- `to_wallet_id` (`TEXT REFERENCES wallets(id)`) — dompet tujuan khusus tipe `'transfer'`
- `category_id` (`TEXT REFERENCES categories(id)`)
- `note` (`TEXT`)
- `receipt_uri` (`TEXT`) — path relatif di dalam direktori dokumen aplikasi (contoh: `receipts/rcp_123.jpg`)
- `transaction_date` (`TEXT NOT NULL`) — tanggal & waktu transaksi
- `source_type` (`TEXT`) — `'manual' | 'recurring' | 'debt' | 'savings'`
- `source_ref_id` (`TEXT`) — referensi opsional ke ID tagihan rutin / pembayaran hutang / setoran tabungan
- `created_at` (`TEXT NOT NULL`), `updated_at` (`TEXT NOT NULL`)

**Indeks performa**:
- `idx_transactions_date` pada `(transaction_date DESC)`
- `idx_transactions_wallet` pada `(wallet_id, to_wallet_id)`
- `idx_transactions_category_date` pada `(category_id, transaction_date)`

### 3.5. `budgets`
- `id` (`TEXT PRIMARY KEY`)
- `category_id` (`TEXT NOT NULL UNIQUE REFERENCES categories(id)`)
- `monthly_limit` (`INTEGER NOT NULL CHECK (monthly_limit > 0)`)
- `alert_threshold_percent` (`INTEGER NOT NULL DEFAULT 80`)
- `is_active` (`INTEGER NOT NULL DEFAULT 1`)
- `created_at` (`TEXT NOT NULL`), `updated_at` (`TEXT NOT NULL`)

### 3.6. `recurring_templates`
- `id` (`TEXT PRIMARY KEY`)
- `title` (`TEXT NOT NULL`) — contoh: `"Tagihan Listrik PLN"`, `"WiFi IndiHome"`, `"Gaji Bulanan"`
- `type` (`TEXT NOT NULL`) — `'expense' | 'income'`
- `amount` (`INTEGER NOT NULL`)
- `wallet_id` (`TEXT NOT NULL REFERENCES wallets(id)`)
- `category_id` (`TEXT NOT NULL REFERENCES categories(id)`)
- `frequency` (`TEXT NOT NULL`) — `'daily' | 'weekly' | 'monthly' | 'yearly'`
- `day_of_month` (`INTEGER`) — `1..31` (untuk bulanan)
- `auto_record` (`INTEGER NOT NULL DEFAULT 0`) — `0` = Notifikasi + Konfirmasi 1-klik (default), `1` = Catat Otomatis
- `next_due_date` (`TEXT NOT NULL`)
- `reminder_days_before` (`INTEGER NOT NULL DEFAULT 1`)
- `is_active` (`INTEGER NOT NULL DEFAULT 1`)
- `created_at` (`TEXT NOT NULL`), `updated_at` (`TEXT NOT NULL`)

### 3.7. `savings_goals` & `savings_entries`
- **`savings_goals`**: `id`, `name`, `target_amount`, `current_amount`, `target_date`, `linked_wallet_id` (opsional), `icon`, `color`, `is_completed`, `created_at`, `updated_at`.
- **`savings_entries`**: `id`, `goal_id`, `transaction_id` (opsional, jika memotong/menambah saldo dompet), `type` (`'deposit' | 'withdraw'`), `amount`, `note`, `entry_date`, `created_at`.

### 3.8. `debts` & `debt_payments`
- **`debts`**: `id`, `kind` (`'payable'` = hutang/cicilan saya, `'receivable'` = piutang orang ke saya), `person_name`, `title`, `total_amount`, `remaining_amount`, `due_date`, `status` (`'ongoing' | 'paid'`), `note`, `created_at`, `updated_at`.
- **`debt_payments`**: `id`, `debt_id`, `transaction_id` (terhubung ke mutasi dompet), `wallet_id`, `amount`, `note`, `payment_date`, `created_at`.

---

## 4. Arsitektur Backup & Restore `.zip`
Agar foto struk tidak patah saat pindah HP, path `receipt_uri` di database disimpan sebagai **path relatif** (`receipts/<filename>.jpg`), bukan path absolut sistem operasi.

Struktur isi file `save2safe-backup-YYYY-MM-DD.zip`:
```text
├── manifest.json           # { app: "save2safe", schemaVersion: 1, exportedAt: "...", txCount: ... }
├── database/
│   └── save2safe.db        # Snapshot bersih database SQLite (setelah WAL checkpoint)
└── receipts/
    ├── rcp_01.jpg          # Foto struk terkompresi (~80-150 KB per foto)
    └── rcp_02.jpg
```

**Alur Restore Aman**:
1. Ekstrak `.zip` ke folder sementara (`cache/restore_staging/`).
2. Validasi `manifest.json` dan jalankan pengecekan `PRAGMA integrity_check` pada file SQLite hasil ekstrak.
3. Hanya jika 100% valid: tutup koneksi DB aktif, cadangkan DB lama sementara, pindahkan DB baru & folder `receipts/`, buka ulang koneksi DB, dan jadwalkan ulang notifikasi lokal aktif.

---

## 5. Strategi Build File `.apk`
- PC development saat ini memiliki `Node.js v22.21` dan `Android SDK` (`AppData\Local\Android\Sdk`).
- Tersedia **2 opsi pembuatan `.apk` rilis**:
  1. **Local Android Build di PC** (`npx expo prebuild --platform android` + `./gradlew assembleRelease` setelah memasang OpenJDK 17) — 100% gratis, tanpa antrean cloud, bisa dilakukan kapan saja secara offline.
  2. **EAS Cloud Build** (`eas build -p android --profile preview` dengan `"buildType": "apk"` di `eas.json`) — alternatif cloud bila dibutuhkan.
