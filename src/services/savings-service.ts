import type { SqlDatabase } from '@/db/types';
import { insertTransactionInActiveTx } from '@/services/ledger-service';
import { assertIntegerRupiah } from '@/utils/currency';

export interface SavingsGoalRow {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  linked_wallet_id: string | null;
  icon: string;
  color: string;
  is_completed: number;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoalView extends SavingsGoalRow {
  linked_wallet_name: string | null;
  percent: number;
  remainingAmount: number;
}

export interface SavingsEntryView {
  id: string;
  goal_id: string;
  transaction_id: string | null;
  type: 'deposit' | 'withdraw';
  amount: number;
  note: string | null;
  entry_date: string;
  created_at: string;
}

export interface CreateSavingsGoalInput {
  id: string;
  name: string;
  targetAmount: number;
  initialAmount?: number;
  targetDate?: string | null;
  linkedWalletId?: string | null;
  icon: string;
  color: string;
}

export interface UpdateSavingsGoalPatch {
  name?: string;
  targetAmount?: number;
  targetDate?: string | null;
  linkedWalletId?: string | null;
  icon?: string;
  color?: string;
}

export interface ContributeSavingsInput {
  entryId: string;
  transactionId: string;
  goalId: string;
  amount: number;
  sourceWalletId?: string | null;
  note?: string | null;
  entryDate: string;
}

export interface WithdrawSavingsInput {
  entryId: string;
  transactionId: string;
  goalId: string;
  amount: number;
  destinationWalletId?: string | null;
  note?: string | null;
  entryDate: string;
}

export async function createSavingsGoal(
  db: SqlDatabase,
  input: CreateSavingsGoalInput
): Promise<SavingsGoalRow> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Nama target tabungan tidak boleh kosong');
  }
  const targetAmount = assertIntegerRupiah(input.targetAmount);
  if (targetAmount <= 0) {
    throw new Error('Nominal target tabungan harus lebih dari Rp 0');
  }
  const currentAmount = assertIntegerRupiah(input.initialAmount ?? 0);
  if (currentAmount < 0) {
    throw new Error('Nominal tabungan awal tidak boleh negatif');
  }

  const now = new Date().toISOString();
  const isCompleted = currentAmount >= targetAmount ? 1 : 0;

  await db.runAsync(
    `INSERT INTO savings_goals (
      id, name, target_amount, current_amount, target_date, linked_wallet_id,
      icon, color, is_completed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.id,
    name,
    targetAmount,
    currentAmount,
    input.targetDate ?? null,
    input.linkedWalletId ?? null,
    input.icon,
    input.color,
    isCompleted,
    now,
    now
  );

  const created = await db.getFirstAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals WHERE id = ?',
    input.id
  );
  if (!created) {
    throw new Error('Gagal membuat target tabungan');
  }
  return created;
}

export async function updateSavingsGoal(
  db: SqlDatabase,
  goalId: string,
  patch: UpdateSavingsGoalPatch
): Promise<SavingsGoalRow> {
  const existing = await db.getFirstAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals WHERE id = ?',
    goalId
  );
  if (!existing) {
    throw new Error(`Target tabungan tidak ditemukan: ${goalId}`);
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('Nama target tabungan tidak boleh kosong');
  }
  const nextTarget =
    patch.targetAmount !== undefined
      ? assertIntegerRupiah(patch.targetAmount)
      : existing.target_amount;
  if (nextTarget <= 0) {
    throw new Error('Nominal target tabungan harus lebih dari Rp 0');
  }

  const nextCompleted = existing.current_amount >= nextTarget ? 1 : 0;
  const now = new Date().toISOString();

  await db.runAsync(
    `UPDATE savings_goals
     SET name = ?, target_amount = ?, target_date = ?, linked_wallet_id = ?,
         icon = ?, color = ?, is_completed = ?, updated_at = ?
     WHERE id = ?`,
    nextName,
    nextTarget,
    patch.targetDate !== undefined ? patch.targetDate : existing.target_date,
    patch.linkedWalletId !== undefined ? patch.linkedWalletId : existing.linked_wallet_id,
    patch.icon ?? existing.icon,
    patch.color ?? existing.color,
    nextCompleted,
    now,
    goalId
  );

  const updated = await db.getFirstAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals WHERE id = ?',
    goalId
  );
  if (!updated) {
    throw new Error('Gagal membaca target tabungan setelah diperbarui');
  }
  return updated;
}

export async function deleteSavingsGoal(
  db: SqlDatabase,
  goalId: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM savings_entries WHERE goal_id = ?', goalId);
    await db.runAsync('DELETE FROM savings_goals WHERE id = ?', goalId);
  });
}

export async function listSavingsGoals(
  db: SqlDatabase
): Promise<{ totalSaved: number; goals: SavingsGoalView[] }> {
  const rows = await db.getAllAsync<
    SavingsGoalRow & { linked_wallet_name: string | null }
  >(
    `SELECT g.*, w.name AS linked_wallet_name
     FROM savings_goals g
     LEFT JOIN wallets w ON w.id = g.linked_wallet_id
     ORDER BY g.is_completed ASC, g.created_at DESC`
  );

  let totalSaved = 0;
  const goals: SavingsGoalView[] = rows.map((r) => {
    totalSaved += r.current_amount;
    const percent = Math.min(100, Math.round((r.current_amount / Math.max(1, r.target_amount)) * 100));
    const remainingAmount = Math.max(0, r.target_amount - r.current_amount);
    return {
      ...r,
      percent,
      remainingAmount,
    };
  });

  return { totalSaved, goals };
}

export async function listSavingsEntries(
  db: SqlDatabase,
  goalId: string
): Promise<SavingsEntryView[]> {
  return db.getAllAsync<SavingsEntryView>(
    `SELECT * FROM savings_entries WHERE goal_id = ? ORDER BY entry_date DESC, created_at DESC`,
    goalId
  );
}

/**
 * Atomically deposits into a savings goal and records the linked wallet transaction.
 * - If goal has a `linked_wallet_id` distinct from `sourceWalletId`, performs a wallet `transfer`.
 * - Otherwise if `sourceWalletId` is provided, deducts from `sourceWalletId` as a savings allocation `expense`.
 */
export async function contributeToSavingsGoal(
  db: SqlDatabase,
  input: ContributeSavingsInput
): Promise<SavingsGoalRow> {
  const amount = assertIntegerRupiah(input.amount);
  if (amount <= 0) {
    throw new Error('Nominal setoran tabungan harus lebih dari Rp 0');
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const goal = await db.getFirstAsync<SavingsGoalRow>(
      'SELECT * FROM savings_goals WHERE id = ?',
      input.goalId
    );
    if (!goal) {
      throw new Error(`Target tabungan tidak ditemukan: ${input.goalId}`);
    }

    // Verify linked wallet still exists and is active (fallback cleanly if archived/removed)
    let activeLinkedWalletId: string | null = null;
    if (goal.linked_wallet_id) {
      const linkedRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
        goal.linked_wallet_id
      );
      activeLinkedWalletId = linkedRow?.id ?? null;
    }

    let createdTxId: string | null = null;
    if (input.sourceWalletId) {
      if (activeLinkedWalletId && activeLinkedWalletId !== input.sourceWalletId) {
        await insertTransactionInActiveTx(db, {
          id: input.transactionId,
          type: 'transfer',
          amount,
          walletId: input.sourceWalletId,
          toWalletId: activeLinkedWalletId,
          note: input.note?.trim() || `Setor tabungan: ${goal.name}`,
          transactionDate: input.entryDate,
          sourceType: 'savings',
          sourceRefId: goal.id,
        });
        createdTxId = input.transactionId;
      } else if (!activeLinkedWalletId) {
        await insertTransactionInActiveTx(db, {
          id: input.transactionId,
          type: 'expense',
          amount,
          walletId: input.sourceWalletId,
          categoryId: 'cat-exp-lainnya',
          note: input.note?.trim() || `Setor tabungan: ${goal.name}`,
          transactionDate: input.entryDate,
          sourceType: 'savings',
          sourceRefId: goal.id,
        });
        createdTxId = input.transactionId;
      }
      // If activeLinkedWalletId === input.sourceWalletId, funds are already inside the linked
      // savings wallet; record goal allocation progress without double-counting wallet balance.
    }

    const nextAmount = goal.current_amount + amount;
    const isCompleted = nextAmount >= goal.target_amount ? 1 : 0;

    await db.runAsync(
      `UPDATE savings_goals SET current_amount = ?, is_completed = ?, updated_at = ? WHERE id = ?`,
      nextAmount,
      isCompleted,
      now,
      goal.id
    );

    await db.runAsync(
      `INSERT INTO savings_entries (id, goal_id, transaction_id, type, amount, note, entry_date, created_at)
       VALUES (?, ?, ?, 'deposit', ?, ?, ?, ?)`,
      input.entryId,
      goal.id,
      createdTxId,
      amount,
      input.note?.trim() || null,
      input.entryDate,
      now
    );
  });

  const updated = await db.getFirstAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals WHERE id = ?',
    input.goalId
  );
  if (!updated) {
    throw new Error('Gagal membaca target tabungan setelah setoran');
  }
  return updated;
}

/**
 * Atomically withdraws from a savings goal and returns funds to the chosen wallet.
 */
export async function withdrawFromSavingsGoal(
  db: SqlDatabase,
  input: WithdrawSavingsInput
): Promise<SavingsGoalRow> {
  const amount = assertIntegerRupiah(input.amount);
  if (amount <= 0) {
    throw new Error('Nominal penarikan harus lebih dari Rp 0');
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const goal = await db.getFirstAsync<SavingsGoalRow>(
      'SELECT * FROM savings_goals WHERE id = ?',
      input.goalId
    );
    if (!goal) {
      throw new Error(`Target tabungan tidak ditemukan: ${input.goalId}`);
    }
    if (amount > goal.current_amount) {
      throw new Error('Nominal penarikan melebihi saldo tabungan yang terkumpul');
    }

    // Verify linked wallet still exists and is active (fallback cleanly if archived/removed)
    let activeLinkedWalletId: string | null = null;
    if (goal.linked_wallet_id) {
      const linkedRow = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
        goal.linked_wallet_id
      );
      activeLinkedWalletId = linkedRow?.id ?? null;
    }

    let createdTxId: string | null = null;
    if (input.destinationWalletId) {
      if (activeLinkedWalletId && activeLinkedWalletId !== input.destinationWalletId) {
        await insertTransactionInActiveTx(db, {
          id: input.transactionId,
          type: 'transfer',
          amount,
          walletId: activeLinkedWalletId,
          toWalletId: input.destinationWalletId,
          note: input.note?.trim() || `Tarik tabungan: ${goal.name}`,
          transactionDate: input.entryDate,
          sourceType: 'savings',
          sourceRefId: goal.id,
        });
        createdTxId = input.transactionId;
      } else if (!activeLinkedWalletId) {
        await insertTransactionInActiveTx(db, {
          id: input.transactionId,
          type: 'income',
          amount,
          walletId: input.destinationWalletId,
          categoryId: 'cat-inc-lainnya',
          note: input.note?.trim() || `Tarik tabungan: ${goal.name}`,
          transactionDate: input.entryDate,
          sourceType: 'savings',
          sourceRefId: goal.id,
        });
        createdTxId = input.transactionId;
      }
    }

    const nextAmount = goal.current_amount - amount;
    const isCompleted = nextAmount >= goal.target_amount ? 1 : 0;

    await db.runAsync(
      `UPDATE savings_goals SET current_amount = ?, is_completed = ?, updated_at = ? WHERE id = ?`,
      nextAmount,
      isCompleted,
      now,
      goal.id
    );

    await db.runAsync(
      `INSERT INTO savings_entries (id, goal_id, transaction_id, type, amount, note, entry_date, created_at)
       VALUES (?, ?, ?, 'withdraw', ?, ?, ?, ?)`,
      input.entryId,
      goal.id,
      createdTxId,
      amount,
      input.note?.trim() || null,
      input.entryDate,
      now
    );
  });

  const updated = await db.getFirstAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals WHERE id = ?',
    input.goalId
  );
  if (!updated) {
    throw new Error('Gagal membaca target tabungan setelah penarikan');
  }
  return updated;
}
