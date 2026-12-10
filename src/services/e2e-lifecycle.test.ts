import { CURRENT_SCHEMA_VERSION, migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { getAnalyticsReport } from '@/services/analytics-service';
import {
  buildBackupZipBytes,
  evaluateBackupReminder,
  parseAndValidateBackupZip,
} from '@/services/backup-archive';
import { getMonthlyBudgetsSummary, upsertBudget } from '@/services/budget-service';
import { createDebt, getDebtDetail, recordDebtPayment } from '@/services/debt-service';
import {
  adjustWalletBalance,
  createWallet,
  getTotalActiveBalance,
  getWalletById,
  recordTransaction,
} from '@/services/ledger-service';
import {
  confirmRecurringTemplate,
  createRecurringTemplate,
  processAutoRecordRecurring,
} from '@/services/recurring-service';
import {
  contributeToSavingsGoal,
  createSavingsGoal,
  withdrawFromSavingsGoal,
} from '@/services/savings-service';
import {
  getAppSetting,
  queryTransactions,
  setAppSetting,
} from '@/services/wallet-category-service';
import { evaluateCalculatorExpression } from '@/utils/calculator';

/**
 * End-to-End integration test simulating a full real-world Indonesian family workflow
 * across every single module of save2safe (Wallets -> Calculator Input -> Transfer ->
 * Balance Adjust -> Budgets -> Recurring -> Savings -> Debts -> Safe Meter -> Backup .zip).
 */
describe('save2safe end-to-end financial lifecycle (real SQLite)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
  });

  afterEach(() => {
    db.close();
  });

  it('maintains 100% Rupiah integer accuracy across all 9 PRD modules simultaneously', async () => {
    // 1. Settings: flexible payday on 25th + dark mode preference
    await setAppSetting(db, 'cycle_start_day', '25');
    await setAppSetting(db, 'theme_mode', 'dark');
    expect(await getAppSetting(db, 'cycle_start_day')).toBe('25');
    expect(await getAppSetting(db, 'theme_mode')).toBe('dark');

    // 2. Create 3 wallets (2 active + 1 separate vault)
    await createWallet(db, {
      id: 'w-bca',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 2_000_000,
      icon: 'bank',
      color: '#248AF0',
      includeInTotal: true,
    });
    await createWallet(db, {
      id: 'w-tunai',
      name: 'Tunai Dapur',
      type: 'cash',
      initialBalance: 500_000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });
    await createWallet(db, {
      id: 'w-darurat',
      name: 'Brankas Darurat',
      type: 'savings',
      initialBalance: 3_000_000,
      icon: 'safe_shield',
      color: '#12A569',
      includeInTotal: false,
    });

    // 3. Record Salary Income (+8.500.000 -> BCA = 10.500.000)
    await recordTransaction(db, {
      id: 'tx-gaji',
      type: 'income',
      amount: 8_500_000,
      walletId: 'w-bca',
      categoryId: 'cat-inc-gaji',
      note: 'Gaji Bulanan',
      transactionDate: '2026-11-25T08:00:00.000Z',
    });

    // 4. Transfer 1.500.000 from BCA -> Tunai Dapur (+ admin fee 2.500)
    // BCA = 10.500.000 - 1.502.500 = 8.997.500 | Tunai = 2.000.000
    await recordTransaction(db, {
      id: 'tx-trf',
      type: 'transfer',
      amount: 1_500_000,
      transferFee: 2_500,
      walletId: 'w-bca',
      toWalletId: 'w-tunai',
      note: 'Uang belanja dapur',
      transactionDate: '2026-11-26T09:00:00.000Z',
    });

    // 5. Grocery expense computed via built-in calculator + compressed receipt
    const grocerySum = evaluateCalculatorExpression('45.000 + 80.000 + 60.000');
    expect(grocerySum).toBe(185_000);
    await recordTransaction(db, {
      id: 'tx-dapur',
      type: 'expense',
      amount: grocerySum!,
      walletId: 'w-tunai',
      categoryId: 'cat-exp-dapur',
      note: 'Pasar pagi',
      receiptUri: 'file:///app/receipts/rcp_20261201.jpg',
      transactionDate: '2026-12-01T07:30:00.000Z',
    });
    // Tunai = 1.815.000

    // 6. Balance adjustment on Tunai (+15.000 selisih uang koin -> Tunai = 1.830.000)
    await adjustWalletBalance(db, {
      id: 'tx-adj',
      walletId: 'w-tunai',
      targetBalance: 1_830_000,
      note: 'Hitung ulang dompet fisik',
      transactionDate: '2026-12-02T12:00:00.000Z',
    });

    // 7. Budgets (Belanja Dapur limit 200.000 -> 185.000 = 93% Waspada)
    await upsertBudget(db, {
      id: 'bud-dapur',
      categoryId: 'cat-exp-dapur',
      monthlyLimit: 200_000,
    });
    const budgets = await getMonthlyBudgetsSummary(db, '2026-12-10', 25);
    expect(budgets.items[0].status).toBe('waspada');
    expect(budgets.items[0].percent).toBe(93);

    // 8. Recurring bills: WiFi auto-record (320.000) + PLN confirm 1-click edited (380.000)
    await createRecurringTemplate(db, {
      id: 'rec-wifi',
      title: 'WiFi IndiHome',
      type: 'expense',
      amount: 320_000,
      walletId: 'w-bca',
      categoryId: 'cat-exp-internet',
      frequency: 'monthly',
      dayOfMonth: 5,
      autoRecord: true,
      nextDueDate: '2026-12-05',
      reminderDaysBefore: 1,
    });
    await createRecurringTemplate(db, {
      id: 'rec-pln',
      title: 'Listrik PLN',
      type: 'expense',
      amount: 350_000,
      walletId: 'w-bca',
      categoryId: 'cat-exp-listrik',
      frequency: 'monthly',
      dayOfMonth: 10,
      autoRecord: false,
      nextDueDate: '2026-12-10',
      reminderDaysBefore: 1,
    });

    expect(await processAutoRecordRecurring(db, '2026-12-10')).toBe(1);
    await confirmRecurringTemplate(db, 'rec-pln', {
      transactionId: 'tx-pln',
      overrideAmount: 380_000,
      transactionDate: '2026-12-10T08:30:00.000Z',
    });
    // BCA = 8.997.500 - 320.000 - 380.000 = 8.297.500

    // 9. Savings goal linked to Brankas Darurat: deposit 1.000.000, withdraw 200.000
    await createSavingsGoal(db, {
      id: 'goal-1',
      name: 'Dana Darurat',
      targetAmount: 10_000_000,
      initialAmount: 3_000_000,
      linkedWalletId: 'w-darurat',
      icon: 'safe_shield',
      color: '#12A569',
    });
    await contributeToSavingsGoal(db, {
      entryId: 'se-1',
      transactionId: 'tx-se-1',
      goalId: 'goal-1',
      amount: 1_000_000,
      sourceWalletId: 'w-bca',
      entryDate: '2026-12-06T09:00:00.000Z',
    });
    await withdrawFromSavingsGoal(db, {
      entryId: 'se-2',
      transactionId: 'tx-se-2',
      goalId: 'goal-1',
      amount: 200_000,
      destinationWalletId: 'w-bca',
      entryDate: '2026-12-07T09:00:00.000Z',
    });
    // BCA = 8.297.500 - 1.000.000 + 200.000 = 7.497.500
    // Brankas Darurat = 3.000.000 + 1.000.000 - 200.000 = 3.800.000

    // 10. Debt installment: pay 700.000 in full -> status becomes paid
    await createDebt(db, {
      id: 'debt-1',
      kind: 'payable',
      personName: 'Leasing',
      title: 'Cicilan Motor',
      totalAmount: 700_000,
      dueDate: '2026-12-15',
    });
    await recordDebtPayment(db, {
      paymentId: 'dp-1',
      transactionId: 'tx-dp-1',
      debtId: 'debt-1',
      walletId: 'w-bca',
      amount: 700_000,
      paymentDate: '2026-12-09T10:00:00.000Z',
    });
    // BCA = 7.497.500 - 700.000 = 6.797.500

    expect((await getDebtDetail(db, 'debt-1'))?.debt.status).toBe('paid');
    expect((await getWalletById(db, 'w-bca'))?.balance).toBe(6_797_500);
    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(1_830_000);
    expect((await getWalletById(db, 'w-darurat'))?.balance).toBe(3_800_000);
    // Active total excludes Brankas Darurat (include_in_total = 0)
    expect(await getTotalActiveBalance(db)).toBe(8_627_500);

    // 11. Analytics & Safe Meter across payday cycle (25 Nov - 24 Dec)
    const report = await getAnalyticsReport(db, '2026-12-10', 25);
    expect(report.cashflow.totalIncome).toBe(8_500_000);
    // Expenses = 2.500 (trf fee) + 185.000 (dapur) + 320.000 (wifi) + 380.000 (pln) + 700.000 (cicilan) = 1.587.500
    expect(report.cashflow.totalExpense).toBe(1_587_500);
    expect(report.safeMeter.status).toBe('aman');
    expect(report.safeMeter.score).toBeGreaterThanOrEqual(90);

    // 12. Receipt query & Backup .zip round-trip validation
    const receiptTxs = await queryTransactions(db, { hasReceiptOnly: true });
    expect(receiptTxs).toHaveLength(1);

    const fakeDbBytes = new TextEncoder().encode('SQLite format 3\0e2e-snapshot');
    const zipBytes = await buildBackupZipBytes({
      dbBytes: fakeDbBytes,
      receipts: [{ fileName: 'rcp_20261201.jpg', bytes: new Uint8Array([0xff, 0xd8, 0xff]) }],
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appVersion: '1.0.0',
    });
    const restored = await parseAndValidateBackupZip(zipBytes, CURRENT_SCHEMA_VERSION);
    expect(restored.manifest.receiptCount).toBe(1);

    const rem = evaluateBackupReminder(null, 7, 10, new Date('2026-12-10T10:00:00Z'));
    expect(rem.shouldRemind).toBe(true);
  });
});
