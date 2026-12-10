import type { SqlDatabase } from '@/db/types';
import {
  getCycleCashflowSummary,
  type CycleCashflowSummary,
} from '@/services/ledger-service';
import {
  getCycleRange,
  shiftCycleReference,
  type CycleRange,
} from '@/utils/cycle-date';

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export type SafeMeterStatus = 'aman' | 'cukup' | 'waspada' | 'defisit' | 'kosong';

export interface SafeMeterResult {
  score: number;
  status: SafeMeterStatus;
  headline: string;
  savedAmount: number;
  savedPercent: number;
  spentPercent: number;
}

export interface CategoryExpenseBreakdown {
  categoryId: string;
  categoryName: string;
  icon: string;
  color: string;
  totalAmount: number;
  txCount: number;
  percent: number;
}

export interface MonthlyTrendPoint {
  cycleStart: string;
  cycleEnd: string;
  shortLabel: string;
  fullLabel: string;
  income: number;
  expense: number;
  net: number;
}

export interface AnalyticsReport {
  cycle: CycleRange;
  cashflow: CycleCashflowSummary;
  safeMeter: SafeMeterResult;
  expenseByCategory: CategoryExpenseBreakdown[];
  sixMonthTrend: MonthlyTrendPoint[];
}

export interface DailyExpensePoint {
  date: string;
  shortLabel: string;
  amount: number;
}

export interface WalletDailyExpenseTrend {
  points: DailyExpensePoint[];
  totalExpense: number;
  maxAmount: number;
  peakPoint: DailyExpensePoint | null;
}

/**
 * Calculates the save2safe "Safe Meter" monthly financial health score (0..100).
 * Pure integer Rupiah math, deterministic and easy to understand for everyday family budgeting.
 */
export function calculateSafeMeter(
  totalIncome: number,
  totalExpense: number
): SafeMeterResult {
  if (totalIncome <= 0 && totalExpense <= 0) {
    return {
      score: 0,
      status: 'kosong',
      headline: 'Belum Ada Data Siklus Ini',
      savedAmount: 0,
      savedPercent: 0,
      spentPercent: 0,
    };
  }

  const savedAmount = totalIncome - totalExpense;

  if (totalIncome <= 0 && totalExpense > 0) {
    return {
      score: 20,
      status: 'defisit',
      headline: 'Pengeluaran Tanpa Pemasukan',
      savedAmount,
      savedPercent: 0,
      spentPercent: 100,
    };
  }

  const rawSavedRatio = savedAmount / totalIncome;

  if (savedAmount < 0) {
    // Deficit: score scales down from 40 to 10 depending on overshoot
    const deficitRatio = Math.abs(savedAmount) / totalIncome;
    const score = Math.max(10, Math.round(40 - Math.min(deficitRatio, 1) * 30));
    return {
      score,
      status: 'defisit',
      headline: 'Pengeluaran Melebihi Pemasukan',
      savedAmount,
      savedPercent: 0,
      spentPercent: 100,
    };
  }

  const savedPercent = Math.min(100, Math.max(0, Math.round(rawSavedRatio * 100)));
  const spentPercent = 100 - savedPercent;

  // Score curve:
  // 0% saved -> 45, 20% saved -> 72, 40% saved -> 86, >= 60% saved -> 96..100
  let score: number;
  if (savedPercent >= 60) {
    score = Math.min(100, 95 + Math.round(((savedPercent - 60) / 40) * 5));
  } else if (savedPercent >= 20) {
    score = Math.round(72 + ((savedPercent - 20) / 40) * 23);
  } else {
    score = Math.round(45 + (savedPercent / 20) * 27);
  }

  let status: SafeMeterStatus;
  let headline: string;
  if (savedPercent >= 30) {
    status = 'aman';
    headline = 'Keuangan Bulan Ini Aman';
  } else if (savedPercent >= 20) {
    status = 'cukup';
    headline = 'Keuangan Cukup Terjaga';
  } else {
    status = 'waspada';
    headline = 'Perlu Penghematan Bulan Ini';
  }

  return {
    score,
    status,
    headline,
    savedAmount,
    savedPercent,
    spentPercent,
  };
}

function getShortMonthFromIso(isoDate: string): string {
  const monthNum = Number(isoDate.slice(5, 7));
  return SHORT_MONTHS_ID[monthNum - 1] ?? isoDate.slice(5, 7);
}

function enumerateIsoDates(startIso: string, endIso: string): string[] {
  const [sy, sm, sd] = startIso.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = endIso.slice(0, 10).split('-').map(Number);
  const cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  const dates: string[] = [];
  while (cursor <= end && dates.length < 40) {
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cursor.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export async function getAnalyticsReport(
  db: SqlDatabase,
  referenceDate: Date | string,
  cycleStartDay: number
): Promise<AnalyticsReport> {
  const cycle = getCycleRange(referenceDate, cycleStartDay);
  const cashflow = await getCycleCashflowSummary(db, cycle.start, cycle.end);
  const safeMeter = calculateSafeMeter(cashflow.totalIncome, cashflow.totalExpense);

  const startPrefix = `${cycle.start}T00:00:00.000Z`;
  const endPrefix = `${cycle.end}T23:59:59.999Z`;

  // 1. Expense breakdown by category
  const categoryRows = await db.getAllAsync<{
    category_id: string | null;
    category_name: string | null;
    category_icon: string | null;
    category_color: string | null;
    total_amount: number;
    tx_count: number;
  }>(
    `SELECT
       t.category_id,
       c.name AS category_name,
       c.icon AS category_icon,
       c.color AS category_color,
       COALESCE(SUM(t.amount), 0) AS total_amount,
       COUNT(t.id) AS tx_count
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.type = 'expense'
       AND t.transaction_date >= ?
       AND t.transaction_date <= ?
     GROUP BY t.category_id
     ORDER BY total_amount DESC`,
    startPrefix,
    endPrefix
  );

  // Also include transfer admin fees if > 0 so total matches cashflow.totalExpense 100%
  const transferFeeRow = await db.getFirstAsync<{
    total_fee: number | null;
    tx_count: number;
  }>(
    `SELECT
       COALESCE(SUM(transfer_fee), 0) AS total_fee,
       COUNT(id) AS tx_count
     FROM transactions
     WHERE type = 'transfer'
       AND transfer_fee > 0
       AND transaction_date >= ?
       AND transaction_date <= ?`,
    startPrefix,
    endPrefix
  );

  const rawBuckets: Omit<CategoryExpenseBreakdown, 'percent'>[] = categoryRows.map((row) => ({
    categoryId: row.category_id ?? '__uncategorized__',
    categoryName: row.category_name ?? 'Pengeluaran Lainnya',
    icon: row.category_icon ?? 'wallet',
    color: row.category_color ?? '#475569',
    totalAmount: row.total_amount,
    txCount: row.tx_count,
  }));

  if (transferFeeRow && (transferFeeRow.total_fee ?? 0) > 0) {
    rawBuckets.push({
      categoryId: '__transfer_fee__',
      categoryName: 'Biaya Admin Transfer',
      icon: 'transfer',
      color: '#248AF0',
      totalAmount: transferFeeRow.total_fee ?? 0,
      txCount: transferFeeRow.tx_count,
    });
  }

  rawBuckets.sort((a, b) => b.totalAmount - a.totalAmount);

  const totalExp = cashflow.totalExpense;
  const expenseByCategory: CategoryExpenseBreakdown[] = rawBuckets.map((b) => ({
    ...b,
    percent: totalExp > 0 ? Math.round((b.totalAmount / totalExp) * 100) : 0,
  }));

  // 2. Last 6 cycles cashflow trend (oldest -> current selected cycle)
  const sixMonthTrend: MonthlyTrendPoint[] = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const shiftedRef =
      offset === 0
        ? cycle.start
        : shiftCycleReference(cycle.start, cycleStartDay, offset);
    const shiftedCycle = getCycleRange(shiftedRef, cycleStartDay);
    const summary =
      offset === 0
        ? cashflow
        : await getCycleCashflowSummary(db, shiftedCycle.start, shiftedCycle.end);

    sixMonthTrend.push({
      cycleStart: shiftedCycle.start,
      cycleEnd: shiftedCycle.end,
      shortLabel: getShortMonthFromIso(shiftedCycle.end),
      fullLabel: shiftedCycle.label,
      income: summary.totalIncome,
      expense: summary.totalExpense,
      net: summary.netCashflow,
    });
  }

  return {
    cycle,
    cashflow,
    safeMeter,
    expenseByCategory,
    sixMonthTrend,
  };
}

export async function getWalletDailyExpenseTrend(
  db: SqlDatabase,
  walletId: string,
  cycleStartIso: string,
  cycleEndIso: string
): Promise<WalletDailyExpenseTrend> {
  const startPrefix = `${cycleStartIso.slice(0, 10)}T00:00:00.000Z`;
  const endPrefix = `${cycleEndIso.slice(0, 10)}T23:59:59.999Z`;

  const rows = await db.getAllAsync<{
    day_key: string;
    total_out: number;
  }>(
    `SELECT
       SUBSTR(transaction_date, 1, 10) AS day_key,
       COALESCE(SUM(
         CASE
           WHEN type = 'expense' THEN amount
           WHEN type = 'transfer' THEN transfer_fee
           ELSE 0
         END
       ), 0) AS total_out
     FROM transactions
     WHERE wallet_id = ?
       AND transaction_date >= ?
       AND transaction_date <= ?
     GROUP BY day_key`,
    walletId,
    startPrefix,
    endPrefix
  );

  const dayMap = new Map<string, number>();
  for (const r of rows) {
    dayMap.set(r.day_key, r.total_out);
  }

  const allDates = enumerateIsoDates(cycleStartIso, cycleEndIso);
  let totalExpense = 0;
  let maxAmount = 0;
  let peakPoint: DailyExpensePoint | null = null;

  const points: DailyExpensePoint[] = allDates.map((iso) => {
    const amount = dayMap.get(iso) ?? 0;
    const dayNum = Number(iso.slice(8, 10));
    const shortLabel = `${dayNum} ${getShortMonthFromIso(iso)}`;
    const pt: DailyExpensePoint = { date: iso, shortLabel, amount };
    totalExpense += amount;
    if (amount > maxAmount) {
      maxAmount = amount;
      peakPoint = pt;
    }
    return pt;
  });

  return {
    points,
    totalExpense,
    maxAmount,
    peakPoint,
  };
}
