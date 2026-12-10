import type {
  SqlDatabase,
  TransactionRecord,
  TransactionSourceType,
  TransactionType,
  Wallet,
  WalletType,
} from '@/db/types';
import { assertIntegerRupiah } from '@/utils/currency';

export interface CreateWalletInput {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  icon: string;
  color: string;
  includeInTotal?: boolean;
  sortOrder?: number;
}

export interface RecordTransactionInput {
  id: string;
  type: Exclude<TransactionType, 'adjustment'>;
  amount: number;
  transferFee?: number;
  walletId: string;
  toWalletId?: string | null;
  categoryId?: string | null;
  note?: string | null;
  receiptUri?: string | null;
  transactionDate: string;
  sourceType?: TransactionSourceType;
  sourceRefId?: string | null;
}

export interface UpdateTransactionPatch {
  type?: Exclude<TransactionType, 'adjustment'>;
  amount?: number;
  transferFee?: number;
  walletId?: string;
  toWalletId?: string | null;
  categoryId?: string | null;
  note?: string | null;
  receiptUri?: string | null;
  transactionDate?: string;
}

export interface AdjustWalletBalanceInput {
  id: string;
  walletId: string;
  targetBalance: number;
  note?: string | null;
  transactionDate: string;
}

export interface CycleCashflowSummary {
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
}

interface StoredTransactionRow extends TransactionRecord {
  adjustment_sign: number;
}

function validateNonNegativeInteger(value: number, label: string): number {
  assertIntegerRupiah(value);
  if (value < 0) {
    throw new Error(`${label} tidak boleh negatif: ${value}`);
  }
  return value;
}

async function applyBalanceDelta(
  db: SqlDatabase,
  walletId: string,
  delta: number,
  now: string
): Promise<void> {
  if (delta === 0) return;
  const res = await db.runAsync(
    `UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE id = ?`,
    delta,
    now,
    walletId
  );
  if (res.changes === 0) {
    throw new Error(`Dompet tidak ditemukan: ${walletId}`);
  }
}

async function applyTransactionImpact(
  db: SqlDatabase,
  tx: {
    type: TransactionType;
    amount: number;
    transfer_fee: number;
    adjustment_sign: number;
    wallet_id: string;
    to_wallet_id: string | null;
  },
  multiplier: 1 | -1,
  now: string
): Promise<void> {
  if (tx.type === 'expense') {
    await applyBalanceDelta(db, tx.wallet_id, -tx.amount * multiplier, now);
    return;
  }

  if (tx.type === 'income') {
    await applyBalanceDelta(db, tx.wallet_id, tx.amount * multiplier, now);
    return;
  }

  if (tx.type === 'transfer') {
    if (!tx.to_wallet_id) {
      throw new Error('Dompet tujuan wajib diisi untuk transaksi transfer');
    }
    await applyBalanceDelta(
      db,
      tx.wallet_id,
      -(tx.amount + tx.transfer_fee) * multiplier,
      now
    );
    await applyBalanceDelta(db, tx.to_wallet_id, tx.amount * multiplier, now);
    return;
  }

  if (tx.type === 'adjustment') {
    await applyBalanceDelta(
      db,
      tx.wallet_id,
      tx.amount * tx.adjustment_sign * multiplier,
      now
    );
  }
}

export async function createWallet(
  db: SqlDatabase,
  input: CreateWalletInput
): Promise<Wallet> {
  const initialBalance = assertIntegerRupiah(input.initialBalance);
  const name = input.name.trim();
  if (!name) {
    throw new Error('Nama dompet tidak boleh kosong');
  }

  const now = new Date().toISOString();
  const includeInTotal = input.includeInTotal === false ? 0 : 1;
  const sortOrder = input.sortOrder ?? 0;

  await db.runAsync(
    `INSERT INTO wallets (id, name, type, balance, initial_balance, icon, color, include_in_total, sort_order, is_archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    input.id,
    name,
    input.type,
    initialBalance,
    initialBalance,
    input.icon,
    input.color,
    includeInTotal,
    sortOrder,
    now,
    now
  );

  const created = await getWalletById(db, input.id);
  if (!created) {
    throw new Error('Gagal membuat dompet baru');
  }
  return created;
}

export async function getWalletById(
  db: SqlDatabase,
  walletId: string
): Promise<Wallet | null> {
  return db.getFirstAsync<Wallet>('SELECT * FROM wallets WHERE id = ?', walletId);
}

export async function listActiveWallets(db: SqlDatabase): Promise<Wallet[]> {
  return db.getAllAsync<Wallet>(
    'SELECT * FROM wallets WHERE is_archived = 0 ORDER BY sort_order ASC, created_at ASC'
  );
}

export async function getTotalActiveBalance(db: SqlDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT COALESCE(SUM(balance), 0) AS total FROM wallets WHERE is_archived = 0 AND include_in_total = 1'
  );
  return row?.total ?? 0;
}

/**
 * Internal helper: inserts a transaction and applies its wallet balance delta
 * INSIDE an already-active SQLite transaction (prevents nested BEGIN errors on Android expo-sqlite).
 */
export async function insertTransactionInActiveTx(
  db: SqlDatabase,
  input: RecordTransactionInput
): Promise<void> {
  const amount = validateNonNegativeInteger(input.amount, 'Nominal transaksi');
  if (amount <= 0) {
    throw new Error('Nominal transaksi harus lebih dari 0');
  }

  const transferFee = validateNonNegativeInteger(
    input.transferFee ?? 0,
    'Biaya admin transfer'
  );

  if (input.type === 'transfer') {
    if (!input.toWalletId) {
      throw new Error('Dompet tujuan wajib dipilih untuk transfer');
    }
    if (input.toWalletId === input.walletId) {
      throw new Error('Dompet asal dan tujuan transfer tidak boleh sama');
    }
  }

  const now = new Date().toISOString();
  const toWalletId = input.type === 'transfer' ? (input.toWalletId ?? null) : null;
  const categoryId = input.type === 'transfer' ? null : (input.categoryId ?? null);
  const sourceType = input.sourceType ?? 'manual';

  await db.runAsync(
    `INSERT INTO transactions (
      id, type, amount, transfer_fee, adjustment_sign,
      wallet_id, to_wallet_id, category_id, note, receipt_uri,
      transaction_date, source_type, source_ref_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.id,
    input.type,
    amount,
    input.type === 'transfer' ? transferFee : 0,
    input.walletId,
    toWalletId,
    categoryId,
    input.note ?? null,
    input.receiptUri ?? null,
    input.transactionDate,
    sourceType,
    input.sourceRefId ?? null,
    now,
    now
  );

  await applyTransactionImpact(
    db,
    {
      type: input.type,
      amount,
      transfer_fee: input.type === 'transfer' ? transferFee : 0,
      adjustment_sign: 0,
      wallet_id: input.walletId,
      to_wallet_id: toWalletId,
    },
    1,
    now
  );
}

export async function recordTransaction(
  db: SqlDatabase,
  input: RecordTransactionInput
): Promise<TransactionRecord> {
  await db.withTransactionAsync(async () => {
    await insertTransactionInActiveTx(db, input);
  });

  const saved = await db.getFirstAsync<TransactionRecord>(
    'SELECT * FROM transactions WHERE id = ?',
    input.id
  );
  if (!saved) {
    throw new Error('Gagal membaca transaksi setelah disimpan');
  }
  return saved;
}

export async function updateTransaction(
  db: SqlDatabase,
  transactionId: string,
  patch: UpdateTransactionPatch
): Promise<TransactionRecord> {
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<StoredTransactionRow>(
      'SELECT * FROM transactions WHERE id = ?',
      transactionId
    );
    if (!existing) {
      throw new Error(`Transaksi tidak ditemukan: ${transactionId}`);
    }
    if (existing.type === 'adjustment') {
      throw new Error('Transaksi penyesuaian saldo tidak dapat diedit langsung');
    }

    const nextType = patch.type ?? existing.type;
    const nextAmount = validateNonNegativeInteger(
      patch.amount ?? existing.amount,
      'Nominal transaksi'
    );
    if (nextAmount <= 0) {
      throw new Error('Nominal transaksi harus lebih dari 0');
    }

    const nextTransferFee =
      nextType === 'transfer'
        ? validateNonNegativeInteger(
            patch.transferFee ?? existing.transfer_fee,
            'Biaya admin transfer'
          )
        : 0;
    const nextWalletId = patch.walletId ?? existing.wallet_id;
    const nextToWalletId =
      nextType === 'transfer'
        ? (patch.toWalletId !== undefined ? patch.toWalletId : existing.to_wallet_id)
        : null;

    if (nextType === 'transfer') {
      if (!nextToWalletId) {
        throw new Error('Dompet tujuan wajib dipilih untuk transfer');
      }
      if (nextToWalletId === nextWalletId) {
        throw new Error('Dompet asal dan tujuan transfer tidak boleh sama');
      }
    }

    const nextCategoryId =
      nextType === 'transfer'
        ? null
        : patch.categoryId !== undefined
          ? patch.categoryId
          : existing.category_id;
    const nextNote = patch.note !== undefined ? patch.note : existing.note;
    const nextReceiptUri =
      patch.receiptUri !== undefined ? patch.receiptUri : existing.receipt_uri;
    const nextDate = patch.transactionDate ?? existing.transaction_date;

    // 1. Reverse old balance impact
    await applyTransactionImpact(db, existing, -1, now);

    // 2. Update transaction row
    await db.runAsync(
      `UPDATE transactions
       SET type = ?, amount = ?, transfer_fee = ?, wallet_id = ?, to_wallet_id = ?,
           category_id = ?, note = ?, receipt_uri = ?, transaction_date = ?, updated_at = ?
       WHERE id = ?`,
      nextType,
      nextAmount,
      nextTransferFee,
      nextWalletId,
      nextToWalletId,
      nextCategoryId,
      nextNote,
      nextReceiptUri,
      nextDate,
      now,
      transactionId
    );

    // 3. Apply new balance impact
    await applyTransactionImpact(
      db,
      {
        type: nextType,
        amount: nextAmount,
        transfer_fee: nextTransferFee,
        adjustment_sign: 0,
        wallet_id: nextWalletId,
        to_wallet_id: nextToWalletId,
      },
      1,
      now
    );
  });

  const updated = await db.getFirstAsync<TransactionRecord>(
    'SELECT * FROM transactions WHERE id = ?',
    transactionId
  );
  if (!updated) {
    throw new Error('Gagal membaca transaksi setelah diperbarui');
  }
  return updated;
}

/**
 * Internal helper: deletes a transaction and reverses its wallet balance impact
 * INSIDE an already-active SQLite transaction.
 */
export async function deleteTransactionInActiveTx(
  db: SqlDatabase,
  transactionId: string
): Promise<{ deletedReceiptUri: string | null }> {
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<StoredTransactionRow>(
    'SELECT * FROM transactions WHERE id = ?',
    transactionId
  );
  if (!existing) {
    throw new Error(`Transaksi tidak ditemukan: ${transactionId}`);
  }

  await applyTransactionImpact(db, existing, -1, now);
  await db.runAsync('DELETE FROM transactions WHERE id = ?', transactionId);
  return { deletedReceiptUri: existing.receipt_uri };
}

export async function deleteTransaction(
  db: SqlDatabase,
  transactionId: string
): Promise<{ deletedReceiptUri: string | null }> {
  let deletedReceiptUri: string | null = null;

  await db.withTransactionAsync(async () => {
    const res = await deleteTransactionInActiveTx(db, transactionId);
    deletedReceiptUri = res.deletedReceiptUri;
  });

  return { deletedReceiptUri };
}

export async function adjustWalletBalance(
  db: SqlDatabase,
  input: AdjustWalletBalanceInput
): Promise<TransactionRecord | null> {
  const targetBalance = assertIntegerRupiah(input.targetBalance);
  const now = new Date().toISOString();
  let created = false;

  await db.withTransactionAsync(async () => {
    const wallet = await getWalletById(db, input.walletId);
    if (!wallet) {
      throw new Error(`Dompet tidak ditemukan: ${input.walletId}`);
    }

    const delta = targetBalance - wallet.balance;
    if (delta === 0) {
      return;
    }

    const sign: 1 | -1 = delta > 0 ? 1 : -1;
    const absDelta = Math.abs(delta);

    await db.runAsync(
      `INSERT INTO transactions (
        id, type, amount, transfer_fee, adjustment_sign,
        wallet_id, to_wallet_id, category_id, note, receipt_uri,
        transaction_date, source_type, source_ref_id, created_at, updated_at
      ) VALUES (?, 'adjustment', ?, 0, ?, ?, NULL, NULL, ?, NULL, ?, 'manual', NULL, ?, ?)`,
      input.id,
      absDelta,
      sign,
      input.walletId,
      input.note ?? 'Penyesuaian saldo dompet',
      input.transactionDate,
      now,
      now
    );

    await applyBalanceDelta(db, input.walletId, delta, now);
    created = true;
  });

  if (!created) {
    return null;
  }

  return db.getFirstAsync<TransactionRecord>(
    'SELECT * FROM transactions WHERE id = ?',
    input.id
  );
}

export async function getCycleCashflowSummary(
  db: SqlDatabase,
  cycleStartIso: string,
  cycleEndIso: string
): Promise<CycleCashflowSummary> {
  const startPrefix = `${cycleStartIso.slice(0, 10)}T00:00:00.000`;
  const endPrefix = `${cycleEndIso.slice(0, 10)}T23:59:59.999Z`;

  const row = await db.getFirstAsync<{
    total_income: number | null;
    total_expense: number | null;
  }>(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
       COALESCE(SUM(
         CASE
           WHEN type = 'expense' THEN amount
           WHEN type = 'transfer' THEN transfer_fee
           ELSE 0
         END
       ), 0) AS total_expense
     FROM transactions
     WHERE transaction_date >= ? AND transaction_date <= ?`,
    startPrefix,
    endPrefix
  );

  const totalIncome = row?.total_income ?? 0;
  const totalExpense = row?.total_expense ?? 0;

  return {
    totalIncome,
    totalExpense,
    netCashflow: totalIncome - totalExpense,
  };
}
