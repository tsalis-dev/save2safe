import type { SqlDatabase } from '@/db/types';
import { assertIntegerRupiah } from '@/utils/currency';
import { getCycleRange, type CycleRange } from '@/utils/cycle-date';

export type BudgetHealthStatus = 'aman' | 'waspada' | 'overbudget';

export interface BudgetRow {
  id: string;
  category_id: string;
  monthly_limit: number;
  alert_threshold_percent: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface UpsertBudgetInput {
  id: string;
  categoryId: string;
  monthlyLimit: number;
  alertThresholdPercent?: number;
}

export interface BudgetItemSummary {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  percent: number;
  status: BudgetHealthStatus;
}

export interface MonthlyBudgetsSummary {
  cycle: CycleRange;
  totalLimit: number;
  totalSpent: number;
  totalRemaining: number;
  totalPercent: number;
  items: BudgetItemSummary[];
}

/**
 * Classifies monthly budget health per PRD:
 * - Aman: < 75%
 * - Waspada: 75% – 99%
 * - Overbudget: >= 100%
 */
export function evaluateBudgetStatus(
  spent: number,
  monthlyLimit: number
): { percent: number; remaining: number; status: BudgetHealthStatus } {
  const safeLimit = Math.max(1, monthlyLimit);
  const percent = Math.round((spent / safeLimit) * 100);
  const remaining = monthlyLimit - spent;

  let status: BudgetHealthStatus = 'aman';
  if (percent >= 100) {
    status = 'overbudget';
  } else if (percent >= 75) {
    status = 'waspada';
  }

  return { percent, remaining, status };
}

export async function upsertBudget(
  db: SqlDatabase,
  input: UpsertBudgetInput
): Promise<BudgetRow> {
  const limit = assertIntegerRupiah(input.monthlyLimit);
  if (limit <= 0) {
    throw new Error('Batas anggaran bulanan harus lebih dari Rp 0');
  }
  const threshold = Math.min(100, Math.max(1, Math.trunc(input.alertThresholdPercent ?? 75)));
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO budgets (id, category_id, monthly_limit, alert_threshold_percent, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(category_id) DO UPDATE SET
       monthly_limit = excluded.monthly_limit,
       alert_threshold_percent = excluded.alert_threshold_percent,
       is_active = 1,
       updated_at = excluded.updated_at`,
    input.id,
    input.categoryId,
    limit,
    threshold,
    now,
    now
  );

  const row = await db.getFirstAsync<BudgetRow>(
    'SELECT * FROM budgets WHERE category_id = ?',
    input.categoryId
  );
  if (!row) {
    throw new Error('Gagal menyimpan pos budget');
  }
  return row;
}

export async function deleteBudget(
  db: SqlDatabase,
  budgetId: string
): Promise<void> {
  await db.runAsync('DELETE FROM budgets WHERE id = ?', budgetId);
}

export async function getMonthlyBudgetsSummary(
  db: SqlDatabase,
  referenceDate: Date | string,
  cycleStartDay: number
): Promise<MonthlyBudgetsSummary> {
  const cycle = getCycleRange(referenceDate, cycleStartDay);
  const startPrefix = `${cycle.start}T00:00:00.000Z`;
  const endPrefix = `${cycle.end}T23:59:59.999Z`;

  const rows = await db.getAllAsync<{
    id: string;
    category_id: string;
    monthly_limit: number;
    category_name: string;
    category_icon: string;
    category_color: string;
    spent: number;
  }>(
    `SELECT
       b.id,
       b.category_id,
       b.monthly_limit,
       c.name AS category_name,
       c.icon AS category_icon,
       c.color AS category_color,
       COALESCE((
         SELECT SUM(t.amount)
         FROM transactions t
         WHERE t.type = 'expense'
           AND t.category_id = b.category_id
           AND t.transaction_date >= ?
           AND t.transaction_date <= ?
       ), 0) AS spent
     FROM budgets b
     JOIN categories c ON c.id = b.category_id
     WHERE b.is_active = 1
     ORDER BY c.sort_order ASC, b.created_at ASC`,
    startPrefix,
    endPrefix
  );

  let totalLimit = 0;
  let totalSpent = 0;

  const items: BudgetItemSummary[] = rows.map((r) => {
    totalLimit += r.monthly_limit;
    totalSpent += r.spent;
    const evaluation = evaluateBudgetStatus(r.spent, r.monthly_limit);
    return {
      id: r.id,
      categoryId: r.category_id,
      categoryName: r.category_name,
      categoryIcon: r.category_icon,
      categoryColor: r.category_color,
      monthlyLimit: r.monthly_limit,
      spent: r.spent,
      remaining: evaluation.remaining,
      percent: evaluation.percent,
      status: evaluation.status,
    };
  });

  // Sort highest usage percentage first so critical budgets stand out clearly
  items.sort((a, b) => b.percent - a.percent);

  const totalPercent = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

  return {
    cycle,
    totalLimit,
    totalSpent,
    totalRemaining: totalLimit - totalSpent,
    totalPercent,
    items,
  };
}
