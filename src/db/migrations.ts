import type { SqlDatabase } from './types';

export const CURRENT_SCHEMA_VERSION = 1;

const SCHEMA_V1_SQL = `
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallets (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('cash', 'bank', 'ewallet', 'savings')),
  balance INTEGER NOT NULL DEFAULT 0,
  initial_balance INTEGER NOT NULL DEFAULT 0,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  include_in_total INTEGER NOT NULL DEFAULT 1 CHECK (include_in_total IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income', 'transfer', 'adjustment')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  transfer_fee INTEGER NOT NULL DEFAULT 0 CHECK (transfer_fee >= 0),
  adjustment_sign INTEGER NOT NULL DEFAULT 0 CHECK (adjustment_sign IN (-1, 0, 1)),
  wallet_id TEXT NOT NULL REFERENCES wallets(id),
  to_wallet_id TEXT REFERENCES wallets(id),
  category_id TEXT REFERENCES categories(id),
  note TEXT,
  receipt_uri TEXT,
  transaction_date TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'recurring', 'debt', 'savings')),
  source_ref_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date
  ON transactions (transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_wallet
  ON transactions (wallet_id, to_wallet_id);

CREATE INDEX IF NOT EXISTS idx_transactions_category_date
  ON transactions (category_id, transaction_date);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL UNIQUE REFERENCES categories(id),
  monthly_limit INTEGER NOT NULL CHECK (monthly_limit > 0),
  alert_threshold_percent INTEGER NOT NULL DEFAULT 80 CHECK (alert_threshold_percent BETWEEN 1 AND 100),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recurring_templates (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  wallet_id TEXT NOT NULL REFERENCES wallets(id),
  category_id TEXT NOT NULL REFERENCES categories(id),
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
  day_of_month INTEGER CHECK (day_of_month IS NULL OR (day_of_month BETWEEN 1 AND 31)),
  auto_record INTEGER NOT NULL DEFAULT 0 CHECK (auto_record IN (0, 1)),
  next_due_date TEXT NOT NULL,
  reminder_days_before INTEGER NOT NULL DEFAULT 1 CHECK (reminder_days_before >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  target_amount INTEGER NOT NULL CHECK (target_amount > 0),
  current_amount INTEGER NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date TEXT,
  linked_wallet_id TEXT REFERENCES wallets(id),
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_entries (
  id TEXT PRIMARY KEY NOT NULL,
  goal_id TEXT NOT NULL REFERENCES savings_goals(id),
  transaction_id TEXT REFERENCES transactions(id),
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdraw')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  note TEXT,
  entry_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('payable', 'receivable')),
  person_name TEXT NOT NULL,
  title TEXT NOT NULL,
  total_amount INTEGER NOT NULL CHECK (total_amount > 0),
  remaining_amount INTEGER NOT NULL CHECK (remaining_amount >= 0),
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'ongoing' CHECK (status IN ('ongoing', 'paid')),
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS debt_payments (
  id TEXT PRIMARY KEY NOT NULL,
  debt_id TEXT NOT NULL REFERENCES debts(id),
  transaction_id TEXT REFERENCES transactions(id),
  wallet_id TEXT NOT NULL REFERENCES wallets(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  note TEXT,
  payment_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

export async function migrateDatabase(db: SqlDatabase): Promise<void> {
  // Pragmas must be applied outside the migration transaction (per expo-sqlite guidelines).
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!versionRow) {
    throw new Error('Tidak dapat membaca versi skema database SQLite');
  }

  if (versionRow.user_version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Versi skema database (${versionRow.user_version}) lebih baru dari yang didukung aplikasi (${CURRENT_SCHEMA_VERSION})`
    );
  }

  if (versionRow.user_version === CURRENT_SCHEMA_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (versionRow.user_version < 1) {
      await db.execAsync(SCHEMA_V1_SQL);
    }
    await db.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
  });
}
