import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { createWallet, recordTransaction } from '@/services/ledger-service';
import {
  calculateSafeMeter,
  getAnalyticsReport,
  getWalletDailyExpenseTrend,
} from '@/services/analytics-service';

describe('analytics-service (TDD)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('calculateSafeMeter', () => {
    it('returns healthy high score when user saves >= 40% of income', () => {
      const meter = calculateSafeMeter(8_500_000, 4_650_000);
      expect(meter.savedAmount).toBe(3_850_000);
      expect(meter.savedPercent).toBe(45);
      expect(meter.spentPercent).toBe(55);
      expect(meter.score).toBeGreaterThanOrEqual(80);
      expect(meter.status).toBe('aman');
      expect(meter.headline).toContain('Aman');
    });

    it('returns waspada when savings ratio is thin (10-19%)', () => {
      const meter = calculateSafeMeter(5_000_000, 4_400_000);
      expect(meter.savedPercent).toBe(12);
      expect(meter.spentPercent).toBe(88);
      expect(meter.status).toBe('waspada');
      expect(meter.score).toBeGreaterThanOrEqual(50);
      expect(meter.score).toBeLessThan(75);
    });

    it('returns defisit when expenses exceed income', () => {
      const meter = calculateSafeMeter(3_000_000, 3_600_000);
      expect(meter.savedAmount).toBe(-600_000);
      expect(meter.savedPercent).toBe(0);
      expect(meter.spentPercent).toBe(100);
      expect(meter.status).toBe('defisit');
      expect(meter.score).toBeLessThan(45);
    });

    it('handles empty cycle (0 income, 0 expense) gracefully', () => {
      const meter = calculateSafeMeter(0, 0);
      expect(meter.score).toBe(0);
      expect(meter.savedPercent).toBe(0);
      expect(meter.spentPercent).toBe(0);
      expect(meter.status).toBe('kosong');
    });
  });

  describe('getAnalyticsReport (real SQLite)', () => {
    it('aggregates cycle cashflow, expense breakdown by category (incl. transfer fee), and 6-cycle trend', async () => {
      await createWallet(db, {
        id: 'w-bank',
        name: 'BCA Gaji',
        type: 'bank',
        initialBalance: 10_000_000,
        icon: 'bank',
        color: '#248AF0',
      });
      await createWallet(db, {
        id: 'w-cash',
        name: 'Tunai Dapur',
        type: 'cash',
        initialBalance: 1_000_000,
        icon: 'wallet',
        color: '#7C5CFA',
      });

      // Previous cycle (Nov 2026)
      await recordTransaction(db, {
        id: 'tx-nov-inc',
        type: 'income',
        amount: 8_000_000,
        walletId: 'w-bank',
        categoryId: 'cat-inc-gaji',
        transactionDate: '2026-11-05T08:00:00.000Z',
      });
      await recordTransaction(db, {
        id: 'tx-nov-exp',
        type: 'expense',
        amount: 3_000_000,
        walletId: 'w-cash',
        categoryId: 'cat-exp-dapur',
        transactionDate: '2026-11-12T08:00:00.000Z',
      });

      // Current cycle (Dec 2026)
      await recordTransaction(db, {
        id: 'tx-dec-inc',
        type: 'income',
        amount: 8_500_000,
        walletId: 'w-bank',
        categoryId: 'cat-inc-gaji',
        transactionDate: '2026-12-01T08:00:00.000Z',
      });
      await recordTransaction(db, {
        id: 'tx-dec-dapur',
        type: 'expense',
        amount: 1_850_000,
        walletId: 'w-cash',
        categoryId: 'cat-exp-dapur',
        transactionDate: '2026-12-04T09:00:00.000Z',
      });
      await recordTransaction(db, {
        id: 'tx-dec-dapur-2',
        type: 'expense',
        amount: 150_000,
        walletId: 'w-cash',
        categoryId: 'cat-exp-dapur',
        transactionDate: '2026-12-08T09:00:00.000Z',
      });
      await recordTransaction(db, {
        id: 'tx-dec-listrik',
        type: 'expense',
        amount: 500_000,
        walletId: 'w-bank',
        categoryId: 'cat-exp-listrik',
        transactionDate: '2026-12-06T12:00:00.000Z',
      });
      // Transfer itself is excluded, only transfer fee counts as expense!
      await recordTransaction(db, {
        id: 'tx-dec-trf',
        type: 'transfer',
        amount: 1_000_000,
        transferFee: 2_500,
        walletId: 'w-bank',
        toWalletId: 'w-cash',
        transactionDate: '2026-12-07T10:00:00.000Z',
      });

      const report = await getAnalyticsReport(db, new Date('2026-12-10T10:00:00.000Z'), 1);

      expect(report.cycle.start).toBe('2026-12-01');
      expect(report.cycle.end).toBe('2026-12-31');
      expect(report.cashflow.totalIncome).toBe(8_500_000);
      expect(report.cashflow.totalExpense).toBe(2_502_500);
      expect(report.cashflow.netCashflow).toBe(5_997_500);

      // Category breakdown sorted descending
      expect(report.expenseByCategory[0].categoryId).toBe('cat-exp-dapur');
      expect(report.expenseByCategory[0].totalAmount).toBe(2_000_000);
      expect(report.expenseByCategory[0].txCount).toBe(2);
      expect(report.expenseByCategory[0].percent).toBe(80);

      expect(report.expenseByCategory[1].categoryId).toBe('cat-exp-listrik');
      expect(report.expenseByCategory[1].totalAmount).toBe(500_000);

      // Transfer admin fee shows up as explicit category bucket
      const feeBucket = report.expenseByCategory.find((c) => c.categoryId === '__transfer_fee__');
      expect(feeBucket?.totalAmount).toBe(2_500);

      // 6-month history ends with Des 2026 and includes Nov 2026
      expect(report.sixMonthTrend).toHaveLength(6);
      expect(report.sixMonthTrend[5].income).toBe(8_500_000);
      expect(report.sixMonthTrend[5].expense).toBe(2_502_500);
      expect(report.sixMonthTrend[4].income).toBe(8_000_000);
      expect(report.sixMonthTrend[4].expense).toBe(3_000_000);
    });
  });

  describe('getWalletDailyExpenseTrend', () => {
    it('builds daily expense series across the active cycle for a specific wallet', async () => {
      await createWallet(db, {
        id: 'w-cash',
        name: 'Tunai Dapur',
        type: 'cash',
        initialBalance: 2_000_000,
        icon: 'wallet',
        color: '#7C5CFA',
      });

      await recordTransaction(db, {
        id: 'tx-d1',
        type: 'expense',
        amount: 100_000,
        walletId: 'w-cash',
        categoryId: 'cat-exp-dapur',
        transactionDate: '2026-12-03T08:00:00.000Z',
      });
      await recordTransaction(db, {
        id: 'tx-d2',
        type: 'expense',
        amount: 145_000,
        walletId: 'w-cash',
        categoryId: 'cat-exp-makan',
        transactionDate: '2026-12-03T18:00:00.000Z',
      });
      await recordTransaction(db, {
        id: 'tx-d3',
        type: 'expense',
        amount: 75_000,
        walletId: 'w-cash',
        categoryId: 'cat-exp-transport',
        transactionDate: '2026-12-10T09:00:00.000Z',
      });

      const trend = await getWalletDailyExpenseTrend(db, 'w-cash', '2026-12-01', '2026-12-31');
      expect(trend.points).toHaveLength(31);
      expect(trend.maxAmount).toBe(245_000);
      expect(trend.peakPoint?.date).toBe('2026-12-03');
      expect(trend.peakPoint?.amount).toBe(245_000);
      expect(trend.totalExpense).toBe(320_000);
    });
  });
});
