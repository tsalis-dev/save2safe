import type { DebtKind, DebtStatus, SqlDatabase } from '@/db/types';
import {
  deleteTransactionInActiveTx,
  insertTransactionInActiveTx,
} from '@/services/ledger-service';
import { assertIntegerRupiah } from '@/utils/currency';

export interface DebtRow {
  id: string;
  kind: DebtKind;
  person_name: string;
  title: string;
  total_amount: number;
  remaining_amount: number;
  due_date: string | null;
  status: DebtStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtView extends DebtRow {
  paidAmount: number;
  progressPercent: number;
}

export interface DebtPaymentView {
  id: string;
  debt_id: string;
  transaction_id: string | null;
  wallet_id: string;
  wallet_name: string;
  amount: number;
  note: string | null;
  payment_date: string;
  created_at: string;
}

export interface CreateDebtInput {
  id: string;
  kind: DebtKind;
  personName: string;
  title: string;
  totalAmount: number;
  dueDate?: string | null;
  note?: string | null;
  /** Optional: link initial loan disbursement directly to a wallet balance */
  initialWalletId?: string | null;
  initialTransactionId?: string;
  initialDate?: string;
}

export interface RecordDebtPaymentInput {
  paymentId: string;
  transactionId: string;
  debtId: string;
  walletId: string;
  amount: number;
  note?: string | null;
  paymentDate: string;
}

export interface DebtsOverview {
  totalPayableRemaining: number;
  payableCount: number;
  totalReceivableRemaining: number;
  receivableCount: number;
  ongoingDebts: DebtView[];
  paidDebts: DebtView[];
}

function enrichDebt(row: DebtRow): DebtView {
  const paidAmount = Math.max(0, row.total_amount - row.remaining_amount);
  const progressPercent = Math.min(
    100,
    Math.round((paidAmount / Math.max(1, row.total_amount)) * 100)
  );
  return {
    ...row,
    paidAmount,
    progressPercent,
  };
}

export async function createDebt(
  db: SqlDatabase,
  input: CreateDebtInput
): Promise<DebtRow> {
  const personName = input.personName.trim();
  const title = input.title.trim();
  if (!personName) {
    throw new Error('Nama pihak/orang tidak boleh kosong');
  }
  if (!title) {
    throw new Error('Judul catatan hutang/piutang tidak boleh kosong');
  }
  const totalAmount = assertIntegerRupiah(input.totalAmount);
  if (totalAmount <= 0) {
    throw new Error('Nominal total harus lebih dari Rp 0');
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO debts (
        id, kind, person_name, title, total_amount, remaining_amount,
        due_date, status, note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ongoing', ?, ?, ?)`,
      input.id,
      input.kind,
      personName,
      title,
      totalAmount,
      totalAmount,
      input.dueDate ? input.dueDate.slice(0, 10) : null,
      input.note?.trim() || null,
      now,
      now
    );

    if (input.initialWalletId && input.initialTransactionId) {
      // Payable received -> money enters wallet (income); Receivable lent -> money leaves wallet (expense)
      await insertTransactionInActiveTx(db, {
        id: input.initialTransactionId,
        type: input.kind === 'payable' ? 'income' : 'expense',
        amount: totalAmount,
        walletId: input.initialWalletId,
        categoryId: input.kind === 'payable' ? 'cat-inc-lainnya' : 'cat-exp-lainnya',
        note:
          input.kind === 'payable'
            ? `Terima pinjaman: ${title} (${personName})`
            : `Pinjamkan ke ${personName}: ${title}`,
        transactionDate: input.initialDate ?? now,
        sourceType: 'debt',
        sourceRefId: input.id,
      });
    }
  });

  const created = await db.getFirstAsync<DebtRow>(
    'SELECT * FROM debts WHERE id = ?',
    input.id
  );
  if (!created) {
    throw new Error('Gagal membuat catatan hutang/piutang');
  }
  return created;
}

export async function recordDebtPayment(
  db: SqlDatabase,
  input: RecordDebtPaymentInput
): Promise<{ debt: DebtRow; paymentId: string }> {
  const amount = assertIntegerRupiah(input.amount);
  if (amount <= 0) {
    throw new Error('Nominal pembayaran harus lebih dari Rp 0');
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const debt = await db.getFirstAsync<DebtRow>(
      'SELECT * FROM debts WHERE id = ?',
      input.debtId
    );
    if (!debt) {
      throw new Error(`Catatan tidak ditemukan: ${input.debtId}`);
    }
    if (debt.remaining_amount <= 0) {
      throw new Error('Catatan ini sudah lunas');
    }
    if (amount > debt.remaining_amount) {
      throw new Error('Nominal pembayaran melebihi sisa yang belum lunas');
    }

    const txType = debt.kind === 'payable' ? 'expense' : 'income';
    const catId = debt.kind === 'payable' ? 'cat-exp-cicilan' : 'cat-inc-piutang';
    const defaultNote =
      debt.kind === 'payable'
        ? `Bayar ${debt.title} (${debt.person_name})`
        : `Terima pelunasan ${debt.title} (${debt.person_name})`;

    await insertTransactionInActiveTx(db, {
      id: input.transactionId,
      type: txType,
      amount,
      walletId: input.walletId,
      categoryId: catId,
      note: input.note?.trim() || defaultNote,
      transactionDate: input.paymentDate,
      sourceType: 'debt',
      sourceRefId: debt.id,
    });

    await db.runAsync(
      `INSERT INTO debt_payments (id, debt_id, transaction_id, wallet_id, amount, note, payment_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.paymentId,
      debt.id,
      input.transactionId,
      input.walletId,
      amount,
      input.note?.trim() || null,
      input.paymentDate,
      now
    );

    const nextRemaining = debt.remaining_amount - amount;
    const nextStatus: DebtStatus = nextRemaining === 0 ? 'paid' : 'ongoing';

    await db.runAsync(
      `UPDATE debts SET remaining_amount = ?, status = ?, updated_at = ? WHERE id = ?`,
      nextRemaining,
      nextStatus,
      now,
      debt.id
    );
  });

  const updated = await db.getFirstAsync<DebtRow>(
    'SELECT * FROM debts WHERE id = ?',
    input.debtId
  );
  if (!updated) {
    throw new Error('Gagal membaca catatan setelah pembayaran');
  }
  return { debt: updated, paymentId: input.paymentId };
}

export async function deleteDebtPayment(
  db: SqlDatabase,
  paymentId: string
): Promise<void> {
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const payment = await db.getFirstAsync<{
      id: string;
      debt_id: string;
      transaction_id: string | null;
      amount: number;
    }>('SELECT id, debt_id, transaction_id, amount FROM debt_payments WHERE id = ?', paymentId);

    if (!payment) {
      throw new Error(`Riwayat pembayaran tidak ditemukan: ${paymentId}`);
    }

    await db.runAsync('DELETE FROM debt_payments WHERE id = ?', paymentId);

    if (payment.transaction_id) {
      await deleteTransactionInActiveTx(db, payment.transaction_id);
    }

    await db.runAsync(
      `UPDATE debts
       SET remaining_amount = MIN(total_amount, remaining_amount + ?),
           status = 'ongoing',
           updated_at = ?
       WHERE id = ?`,
      payment.amount,
      now,
      payment.debt_id
    );
  });
}

export async function deleteDebt(
  db: SqlDatabase,
  debtId: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM debt_payments WHERE debt_id = ?', debtId);
    await db.runAsync('DELETE FROM debts WHERE id = ?', debtId);
  });
}

export async function listDebtsOverview(db: SqlDatabase): Promise<DebtsOverview> {
  const rows = await db.getAllAsync<DebtRow>(
    `SELECT * FROM debts
     ORDER BY
       CASE WHEN status = 'ongoing' THEN 0 ELSE 1 END ASC,
       CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC,
       due_date ASC,
       created_at DESC`
  );

  let totalPayableRemaining = 0;
  let payableCount = 0;
  let totalReceivableRemaining = 0;
  let receivableCount = 0;

  const ongoingDebts: DebtView[] = [];
  const paidDebts: DebtView[] = [];

  for (const row of rows) {
    const view = enrichDebt(row);
    if (row.status === 'ongoing') {
      ongoingDebts.push(view);
      if (row.kind === 'payable') {
        totalPayableRemaining += row.remaining_amount;
        payableCount += 1;
      } else {
        totalReceivableRemaining += row.remaining_amount;
        receivableCount += 1;
      }
    } else {
      paidDebts.push(view);
    }
  }

  return {
    totalPayableRemaining,
    payableCount,
    totalReceivableRemaining,
    receivableCount,
    ongoingDebts,
    paidDebts,
  };
}

export async function getDebtDetail(
  db: SqlDatabase,
  debtId: string
): Promise<{ debt: DebtView; payments: DebtPaymentView[] } | null> {
  const row = await db.getFirstAsync<DebtRow>(
    'SELECT * FROM debts WHERE id = ?',
    debtId
  );
  if (!row) return null;

  const payments = await db.getAllAsync<DebtPaymentView>(
    `SELECT p.*, w.name AS wallet_name
     FROM debt_payments p
     JOIN wallets w ON w.id = p.wallet_id
     WHERE p.debt_id = ?
     ORDER BY p.payment_date DESC, p.created_at DESC`,
    debtId
  );

  return {
    debt: enrichDebt(row),
    payments,
  };
}
