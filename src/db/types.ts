export type SqlBindValue = string | number | null | Uint8Array;

export interface SqlRunResult {
  changes: number;
  lastInsertRowId: number;
}

/**
 * Minimal async SQLite interface compatible with expo-sqlite's SQLiteDatabase
 * and our in-memory Node SQLite adapter for real-SQLite TDD tests.
 */
export interface SqlDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlBindValue[]): Promise<SqlRunResult>;
  getFirstAsync<T>(source: string, ...params: SqlBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SqlBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'savings';
export type CategoryKind = 'expense' | 'income';
export type TransactionType = 'expense' | 'income' | 'transfer' | 'adjustment';
export type TransactionSourceType = 'manual' | 'recurring' | 'debt' | 'savings';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type DebtKind = 'payable' | 'receivable';
export type DebtStatus = 'ongoing' | 'paid';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  initial_balance: number;
  icon: string;
  color: string;
  include_in_total: number;
  sort_order: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  is_system: number;
  sort_order: number;
  is_archived: number;
  created_at: string;
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  amount: number;
  transfer_fee: number;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  note: string | null;
  receipt_uri: string | null;
  transaction_date: string;
  source_type: TransactionSourceType;
  source_ref_id: string | null;
  created_at: string;
  updated_at: string;
}
