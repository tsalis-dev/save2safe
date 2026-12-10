import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { createWallet, recordTransaction } from '@/services/ledger-service';
import {
  deleteBudget,
  evaluateBudgetStatus,
  getMonthlyBudgetsSummary,
  upsertBudget,
} from '@/services/budget-service';

describe('budget-service (TDD)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('evaluateBudgetStatus', () => {
    it('classifies <75% as aman, 75-99% as waspada, and >=100% as overbudget', () => {
      expect(evaluateBudgetStatus(740_000, 1_000_000)).toEqual({
        percent: 74,
        remaining: 260_000,
        status: 'aman',
      });
      expect(evaluateBudgetStatus(750_000, 1_000_000)).toEqual({
        percent: 75,
        remaining: 250_000,
        status: 'waspada',
      });
      expect(evaluateBudgetStatus(990_000, 1_000_000)).toEqual({
        percent: 99,
        remaining: 10_000,
        status: 'waspada',
      });
      expect(evaluateBudgetStatus(1_050_000, 1_000_000)).toEqual({
        percent: 105,
        remaining: -50_000,
        status: 'overbudget',
      });
    });
  });

  it('upserts budgets per category and calculates spent vs limit across flexible payday cycle', async () => {
    await createWallet(db, {
      id: 'w-cash',
      name: 'Tunai Dapur',
      type: 'cash',
      initialBalance: 5_000_000,
      icon: 'wallet',
      color: '#7C5CFA',
    });

    await upsertBudget(db, {
      id: 'bud-dapur',
      categoryId: 'cat-exp-dapur',
      monthlyLimit: 2_500_000,
    });
    await upsertBudget(db, {
      id: 'bud-listrik',
      categoryId: 'cat-exp-listrik',
      monthlyLimit: 1_000_000,
    });
    await upsertBudget(db, {
      id: 'bud-jajan',
      categoryId: 'cat-exp-jajan',
      monthlyLimit: 500_000,
    });

    // Update existing category budget (upsert by categoryId)
    const updated = await upsertBudget(db, {
      id: 'bud-dapur-2',
      categoryId: 'cat-exp-dapur',
      monthlyLimit: 2_000_000,
    });
    expect(updated.monthly_limit).toBe(2_000_000);

    // Flexible payday cycle: starts on 25th -> 25 Nov 2026 to 24 Dec 2026
    await recordTransaction(db, {
      id: 'tx-in-cycle-dapur',
      type: 'expense',
      amount: 1_200_000,
      walletId: 'w-cash',
      categoryId: 'cat-exp-dapur',
      transactionDate: '2026-11-28T08:00:00.000Z',
    });
    await recordTransaction(db, {
      id: 'tx-in-cycle-listrik',
      type: 'expense',
      amount: 850_000,
      walletId: 'w-cash',
      categoryId: 'cat-exp-listrik',
      transactionDate: '2026-12-05T08:00:00.000Z',
    });
    await recordTransaction(db, {
      id: 'tx-in-cycle-jajan',
      type: 'expense',
      amount: 550_000,
      walletId: 'w-cash',
      categoryId: 'cat-exp-jajan',
      transactionDate: '2026-12-10T08:00:00.000Z',
    });
    // Outside cycle (20 Nov) -> must be ignored
    await recordTransaction(db, {
      id: 'tx-old',
      type: 'expense',
      amount: 999_000,
      walletId: 'w-cash',
      categoryId: 'cat-exp-dapur',
      transactionDate: '2026-11-20T08:00:00.000Z',
    });

    const summary = await getMonthlyBudgetsSummary(db, '2026-12-10', 25);
    expect(summary.cycle.start).toBe('2026-11-25');
    expect(summary.cycle.end).toBe('2026-12-24');
    expect(summary.totalLimit).toBe(3_500_000);
    expect(summary.totalSpent).toBe(2_600_000);
    expect(summary.totalPercent).toBe(74);

    const dapur = summary.items.find((i) => i.categoryId === 'cat-exp-dapur')!;
    const listrik = summary.items.find((i) => i.categoryId === 'cat-exp-listrik')!;
    const jajan = summary.items.find((i) => i.categoryId === 'cat-exp-jajan')!;

    expect(dapur.status).toBe('aman');
    expect(dapur.percent).toBe(60);
    expect(listrik.status).toBe('waspada');
    expect(listrik.percent).toBe(85);
    expect(jajan.status).toBe('overbudget');
    expect(jajan.percent).toBe(110);

    await deleteBudget(db, jajan.id);
    const afterDelete = await getMonthlyBudgetsSummary(db, '2026-12-10', 25);
    expect(afterDelete.items).toHaveLength(2);
  });

  it('rejects non-integer or non-positive budget limits', async () => {
    await expect(
      upsertBudget(db, {
        id: 'bud-bad',
        categoryId: 'cat-exp-dapur',
        monthlyLimit: 0,
      })
    ).rejects.toThrow();

    await expect(
      upsertBudget(db, {
        id: 'bud-float',
        categoryId: 'cat-exp-dapur',
        monthlyLimit: 150_000.5,
      })
    ).rejects.toThrow();
  });
});
