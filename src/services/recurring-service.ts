import type {
  RecurringFrequency,
  SqlDatabase,
  TransactionRecord,
} from '@/db/types';
import { insertTransactionInActiveTx } from '@/services/ledger-service';
import { assertIntegerRupiah } from '@/utils/currency';

export type RecurringType = 'expense' | 'income';

export interface RecurringTemplateRow {
  id: string;
  title: string;
  type: RecurringType;
  amount: number;
  wallet_id: string;
  category_id: string;
  frequency: RecurringFrequency;
  day_of_month: number | null;
  auto_record: number;
  next_due_date: string;
  reminder_days_before: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface RecurringTemplateView extends RecurringTemplateRow {
  wallet_name: string;
  category_name: string;
  category_icon: string;
  category_color: string;
  daysUntilDue: number;
}

export interface CreateRecurringTemplateInput {
  id: string;
  title: string;
  type: RecurringType;
  amount: number;
  walletId: string;
  categoryId: string;
  frequency: RecurringFrequency;
  dayOfMonth?: number | null;
  autoRecord?: boolean;
  nextDueDate: string;
  reminderDaysBefore?: number;
}

export interface UpdateRecurringTemplatePatch {
  title?: string;
  type?: RecurringType;
  amount?: number;
  walletId?: string;
  categoryId?: string;
  frequency?: RecurringFrequency;
  dayOfMonth?: number | null;
  autoRecord?: boolean;
  nextDueDate?: string;
  reminderDaysBefore?: number;
  isActive?: boolean;
}

export interface ConfirmRecurringOptions {
  transactionId: string;
  overrideAmount?: number;
  overrideWalletId?: string;
  transactionDate?: string;
}

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
};

function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return { year: y, month: m, day: d };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonthUtc(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function diffDaysYmd(fromYmd: string, toYmd: string): number {
  const a = parseYmd(fromYmd);
  const b = parseYmd(toYmd);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

/**
 * Advances a YYYY-MM-DD due date by 1 period cleanly, preserving preferred dayOfMonth
 * across short months (e.g. Jan 31 -> Feb 28 -> Mar 31).
 */
export function advanceNextDueDate(
  currentDueYmd: string,
  frequency: RecurringFrequency,
  dayOfMonth: number | null
): string {
  const { year, month, day } = parseYmd(currentDueYmd);

  if (frequency === 'daily') {
    const dt = new Date(Date.UTC(year, month - 1, day + 1));
    return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  if (frequency === 'weekly') {
    const dt = new Date(Date.UTC(year, month - 1, day + 7));
    return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  if (frequency === 'monthly') {
    const targetDay = dayOfMonth ?? day;
    const nextMonthIdx = month; // 0-based for next month
    const nextYear = year + Math.floor(nextMonthIdx / 12);
    const nextMonth = (nextMonthIdx % 12) + 1;
    const clampedDay = Math.min(targetDay, daysInMonthUtc(nextYear, nextMonth));
    return formatYmd(nextYear, nextMonth, clampedDay);
  }

  // yearly
  const targetDay = dayOfMonth ?? day;
  const nextYear = year + 1;
  const clampedDay = Math.min(targetDay, daysInMonthUtc(nextYear, month));
  return formatYmd(nextYear, month, clampedDay);
}

export async function createRecurringTemplate(
  db: SqlDatabase,
  input: CreateRecurringTemplateInput
): Promise<RecurringTemplateRow> {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Nama jadwal rutin tidak boleh kosong');
  }
  const amount = assertIntegerRupiah(input.amount);
  if (amount <= 0) {
    throw new Error('Nominal jadwal rutin harus lebih dari Rp 0');
  }

  const now = new Date().toISOString();
  const dueYmd = input.nextDueDate.slice(0, 10);
  const autoRecord = input.autoRecord ? 1 : 0;
  const reminderDays = Math.max(0, Math.trunc(input.reminderDaysBefore ?? 1));
  const dayOfMonth =
    input.frequency === 'monthly' || input.frequency === 'yearly'
      ? (input.dayOfMonth ?? parseYmd(dueYmd).day)
      : null;

  await db.runAsync(
    `INSERT INTO recurring_templates (
      id, title, type, amount, wallet_id, category_id, frequency, day_of_month,
      auto_record, next_due_date, reminder_days_before, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    input.id,
    title,
    input.type,
    amount,
    input.walletId,
    input.categoryId,
    input.frequency,
    dayOfMonth,
    autoRecord,
    dueYmd,
    reminderDays,
    now,
    now
  );

  const created = await db.getFirstAsync<RecurringTemplateRow>(
    'SELECT * FROM recurring_templates WHERE id = ?',
    input.id
  );
  if (!created) {
    throw new Error('Gagal menyimpan jadwal rutin');
  }
  return created;
}

export async function updateRecurringTemplate(
  db: SqlDatabase,
  id: string,
  patch: UpdateRecurringTemplatePatch
): Promise<RecurringTemplateRow> {
  const existing = await db.getFirstAsync<RecurringTemplateRow>(
    'SELECT * FROM recurring_templates WHERE id = ?',
    id
  );
  if (!existing) {
    throw new Error(`Jadwal rutin tidak ditemukan: ${id}`);
  }

  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  if (!nextTitle) {
    throw new Error('Nama jadwal rutin tidak boleh kosong');
  }

  const nextAmount =
    patch.amount !== undefined ? assertIntegerRupiah(patch.amount) : existing.amount;
  if (nextAmount <= 0) {
    throw new Error('Nominal jadwal rutin harus lebih dari Rp 0');
  }

  const nextFreq = patch.frequency ?? existing.frequency;
  const nextDue =
    patch.nextDueDate !== undefined ? patch.nextDueDate.slice(0, 10) : existing.next_due_date;
  const nextDayOfMonth =
    patch.dayOfMonth !== undefined
      ? patch.dayOfMonth
      : nextFreq === 'monthly' || nextFreq === 'yearly'
        ? (existing.day_of_month ?? parseYmd(nextDue).day)
        : null;

  const now = new Date().toISOString();

  await db.runAsync(
    `UPDATE recurring_templates
     SET title = ?, type = ?, amount = ?, wallet_id = ?, category_id = ?,
         frequency = ?, day_of_month = ?, auto_record = ?, next_due_date = ?,
         reminder_days_before = ?, is_active = ?, updated_at = ?
     WHERE id = ?`,
    nextTitle,
    patch.type ?? existing.type,
    nextAmount,
    patch.walletId ?? existing.wallet_id,
    patch.categoryId ?? existing.category_id,
    nextFreq,
    nextDayOfMonth,
    patch.autoRecord !== undefined ? (patch.autoRecord ? 1 : 0) : existing.auto_record,
    nextDue,
    patch.reminderDaysBefore !== undefined
      ? Math.max(0, Math.trunc(patch.reminderDaysBefore))
      : existing.reminder_days_before,
    patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.is_active,
    now,
    id
  );

  const updated = await db.getFirstAsync<RecurringTemplateRow>(
    'SELECT * FROM recurring_templates WHERE id = ?',
    id
  );
  if (!updated) {
    throw new Error('Gagal membaca jadwal rutin setelah diperbarui');
  }
  return updated;
}

export async function deleteRecurringTemplate(
  db: SqlDatabase,
  id: string
): Promise<void> {
  await db.runAsync('DELETE FROM recurring_templates WHERE id = ?', id);
}

export async function getRecurringTemplateById(
  db: SqlDatabase,
  id: string
): Promise<RecurringTemplateRow | null> {
  return db.getFirstAsync<RecurringTemplateRow>(
    'SELECT * FROM recurring_templates WHERE id = ?',
    id
  );
}

/**
 * Splits active recurring templates into:
 * - `dueForConfirm`: Confirm-mode templates due today, overdue, or within their reminder window (e.g., H-1)
 * - `upcoming`: All other active schedules sorted by soonest due date
 */
export async function listRecurringTemplates(
  db: SqlDatabase,
  todayYmd: string
): Promise<{
  dueForConfirm: RecurringTemplateView[];
  upcoming: RecurringTemplateView[];
}> {
  const safeToday = todayYmd.slice(0, 10);

  const rows = await db.getAllAsync<
    RecurringTemplateRow & {
      wallet_name: string;
      category_name: string;
      category_icon: string;
      category_color: string;
    }
  >(
    `SELECT
       r.*,
       w.name AS wallet_name,
       c.name AS category_name,
       c.icon AS category_icon,
       c.color AS category_color
     FROM recurring_templates r
     JOIN wallets w ON w.id = r.wallet_id
     JOIN categories c ON c.id = r.category_id
     WHERE r.is_active = 1
     ORDER BY r.next_due_date ASC, r.created_at ASC`
  );

  const dueForConfirm: RecurringTemplateView[] = [];
  const upcoming: RecurringTemplateView[] = [];

  for (const row of rows) {
    const daysUntilDue = diffDaysYmd(safeToday, row.next_due_date);
    const view: RecurringTemplateView = { ...row, daysUntilDue };
    const confirmWindowDays = Math.max(0, row.reminder_days_before);

    if (row.auto_record === 0 && daysUntilDue <= confirmWindowDays) {
      dueForConfirm.push(view);
    } else {
      upcoming.push(view);
    }
  }

  return { dueForConfirm, upcoming };
}

/**
 * 1-Click Confirm for a recurring template (with optional edited actual amount).
 * Atomically records the transaction (updating wallet balance) and advances next_due_date.
 */
export async function confirmRecurringTemplate(
  db: SqlDatabase,
  templateId: string,
  options: ConfirmRecurringOptions
): Promise<{ transaction: TransactionRecord; nextDueDate: string }> {
  const template = await getRecurringTemplateById(db, templateId);
  if (!template) {
    throw new Error(`Jadwal rutin tidak ditemukan: ${templateId}`);
  }

  const finalAmount =
    options.overrideAmount !== undefined
      ? assertIntegerRupiah(options.overrideAmount)
      : template.amount;
  if (finalAmount <= 0) {
    throw new Error('Nominal konfirmasi harus lebih dari Rp 0');
  }

  const walletId = options.overrideWalletId ?? template.wallet_id;
  const txDate = options.transactionDate ?? new Date().toISOString();
  const nextDue = advanceNextDueDate(
    template.next_due_date,
    template.frequency,
    template.day_of_month
  );
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await insertTransactionInActiveTx(db, {
      id: options.transactionId,
      type: template.type,
      amount: finalAmount,
      walletId,
      categoryId: template.category_id,
      note: template.title,
      transactionDate: txDate,
      sourceType: 'recurring',
      sourceRefId: template.id,
    });

    await db.runAsync(
      'UPDATE recurring_templates SET next_due_date = ?, updated_at = ? WHERE id = ?',
      nextDue,
      now,
      template.id
    );
  });

  const savedTx = await db.getFirstAsync<TransactionRecord>(
    'SELECT * FROM transactions WHERE id = ?',
    options.transactionId
  );
  if (!savedTx) {
    throw new Error('Gagal membaca transaksi setelah konfirmasi tagihan rutin');
  }

  return { transaction: savedTx, nextDueDate: nextDue };
}

/**
 * Skips the current due cycle without touching wallet balance and advances next_due_date.
 */
export async function skipRecurringTemplate(
  db: SqlDatabase,
  templateId: string
): Promise<string> {
  const template = await getRecurringTemplateById(db, templateId);
  if (!template) {
    throw new Error(`Jadwal rutin tidak ditemukan: ${templateId}`);
  }

  const nextDue = advanceNextDueDate(
    template.next_due_date,
    template.frequency,
    template.day_of_month
  );
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE recurring_templates SET next_due_date = ?, updated_at = ? WHERE id = ?',
    nextDue,
    now,
    template.id
  );

  return nextDue;
}

/**
 * Idempotent auto-record processor run on app focus/launch.
 * Only processes active templates where `auto_record = 1` and `next_due_date <= todayYmd`.
 */
export async function processAutoRecordRecurring(
  db: SqlDatabase,
  todayYmd: string,
  idFactory?: () => string
): Promise<number> {
  const safeToday = todayYmd.slice(0, 10);
  const dueAuto = await db.getAllAsync<RecurringTemplateRow>(
    `SELECT * FROM recurring_templates
     WHERE is_active = 1 AND auto_record = 1 AND next_due_date <= ?
     ORDER BY next_due_date ASC`,
    safeToday
  );

  let recordedCount = 0;

  for (const tpl of dueAuto) {
    let cursorDue = tpl.next_due_date;
    let safety = 0;

    while (cursorDue <= safeToday && safety < 24) {
      const nextDue = advanceNextDueDate(cursorDue, tpl.frequency, tpl.day_of_month);
      const txId = idFactory
        ? idFactory()
        : `tx_rec_${tpl.id}_${cursorDue.replace(/-/g, '')}`;
      const now = new Date().toISOString();

      await db.withTransactionAsync(async () => {
        await insertTransactionInActiveTx(db, {
          id: txId,
          type: tpl.type,
          amount: tpl.amount,
          walletId: tpl.wallet_id,
          categoryId: tpl.category_id,
          note: `${tpl.title} (Otomatis)`,
          transactionDate: `${cursorDue}T08:00:00.000`,
          sourceType: 'recurring',
          sourceRefId: tpl.id,
        });

        await db.runAsync(
          'UPDATE recurring_templates SET next_due_date = ?, updated_at = ? WHERE id = ?',
          nextDue,
          now,
          tpl.id
        );
      });

      recordedCount += 1;
      cursorDue = nextDue;
      safety += 1;
    }
  }

  return recordedCount;
}
