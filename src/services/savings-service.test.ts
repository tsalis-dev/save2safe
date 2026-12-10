import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { createWallet, getWalletById } from '@/services/ledger-service';
import {
  contributeToSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  listSavingsEntries,
  listSavingsGoals,
  withdrawFromSavingsGoal,
} from '@/services/savings-service';

describe('savings-service (TDD)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
    await createWallet(db, {
      id: 'w-bank',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 10_000_000,
      icon: 'bank',
      color: '#248AF0',
    });
    await createWallet(db, {
      id: 'w-vault',
      name: 'Brankas Dana Darurat',
      type: 'savings',
      initialBalance: 0,
      icon: 'safe_shield',
      color: '#12A569',
      includeInTotal: false,
    });
  });

  afterEach(() => {
    db.close();
  });

  it('creates goal, deposits via transfer when linked wallet differs, withdraws, and marks completed accurately', async () => {
    await createSavingsGoal(db, {
      id: 'goal-darurat',
      name: 'Dana Darurat Keluarga',
      targetAmount: 5_000_000,
      linkedWalletId: 'w-vault',
      icon: 'safe_shield',
      color: '#12A569',
      targetDate: '2027-06-01',
    });

    // Deposit Rp 3.000.000 from BCA Gaji -> linked Brankas Dana Darurat
    const dep = await contributeToSavingsGoal(db, {
      entryId: 'se-1',
      transactionId: 'tx-se-1',
      goalId: 'goal-darurat',
      amount: 3_000_000,
      sourceWalletId: 'w-bank',
      note: 'Setoran Desember',
      entryDate: '2026-12-10T08:00:00.000Z',
    });

    expect(dep.current_amount).toBe(3_000_000);
    expect(dep.is_completed).toBe(0);
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(7_000_000);
    expect((await getWalletById(db, 'w-vault'))?.balance).toBe(3_000_000);

    // Withdraw Rp 500.000 back to BCA Gaji
    const wd = await withdrawFromSavingsGoal(db, {
      entryId: 'se-2',
      transactionId: 'tx-se-2',
      goalId: 'goal-darurat',
      amount: 500_000,
      destinationWalletId: 'w-bank',
      note: 'Keperluan mendesak',
      entryDate: '2026-12-11T08:00:00.000Z',
    });

    expect(wd.current_amount).toBe(2_500_000);
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(7_500_000);
    expect((await getWalletById(db, 'w-vault'))?.balance).toBe(2_500_000);

    // Complete goal with Rp 2.500.000 more
    const done = await contributeToSavingsGoal(db, {
      entryId: 'se-3',
      transactionId: 'tx-se-3',
      goalId: 'goal-darurat',
      amount: 2_500_000,
      sourceWalletId: 'w-bank',
      entryDate: '2026-12-12T08:00:00.000Z',
    });
    expect(done.current_amount).toBe(5_000_000);
    expect(done.is_completed).toBe(1);

    const overview = await listSavingsGoals(db);
    expect(overview.totalSaved).toBe(5_000_000);
    expect(overview.goals[0].percent).toBe(100);
    expect(overview.goals[0].remainingAmount).toBe(0);

    const entries = await listSavingsEntries(db, 'goal-darurat');
    expect(entries).toHaveLength(3);
  });

  it('allocates from wallet as expense/income when no separate linked wallet is configured', async () => {
    await createSavingsGoal(db, {
      id: 'goal-kurban',
      name: 'Tabungan Kurban',
      targetAmount: 3_000_000,
      icon: 'safe_shield',
      color: '#7C5CFA',
    });

    await contributeToSavingsGoal(db, {
      entryId: 'se-k1',
      transactionId: 'tx-se-k1',
      goalId: 'goal-kurban',
      amount: 1_000_000,
      sourceWalletId: 'w-bank',
      entryDate: '2026-12-10T08:00:00.000Z',
    });
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(9_000_000);

    await expect(
      withdrawFromSavingsGoal(db, {
        entryId: 'se-bad',
        transactionId: 'tx-bad',
        goalId: 'goal-kurban',
        amount: 2_000_000,
        destinationWalletId: 'w-bank',
        entryDate: '2026-12-11T08:00:00.000Z',
      })
    ).rejects.toThrow();

    await deleteSavingsGoal(db, 'goal-kurban');
    const overview = await listSavingsGoals(db);
    expect(overview.goals).toHaveLength(0);
  });

  it('handles same-wallet allocation and archived linked-wallet fallback without error', async () => {
    await createSavingsGoal(db, {
      id: 'goal-same',
      name: 'Dana Sekolah',
      targetAmount: 2_000_000,
      linkedWalletId: 'w-vault',
      icon: 'education',
      color: '#248AF0',
    });

    // Deposit choosing the SAME wallet as linked_wallet_id -> internal allocation, no double transfer
    const depSame = await contributeToSavingsGoal(db, {
      entryId: 'se-same-1',
      transactionId: 'tx-same-1',
      goalId: 'goal-same',
      amount: 500_000,
      sourceWalletId: 'w-vault',
      entryDate: '2026-12-10T08:00:00.000',
    });
    expect(depSame.current_amount).toBe(500_000);
    expect((await getWalletById(db, 'w-vault'))?.balance).toBe(0);

    // Archive the linked wallet -> subsequent deposit from w-bank falls back safely to expense
    await db.runAsync('UPDATE wallets SET is_archived = 1 WHERE id = ?', 'w-vault');

    const depFallback = await contributeToSavingsGoal(db, {
      entryId: 'se-fb-1',
      transactionId: 'tx-fb-1',
      goalId: 'goal-same',
      amount: 400_000,
      sourceWalletId: 'w-bank',
      entryDate: '2026-12-11T08:00:00.000',
    });
    expect(depFallback.current_amount).toBe(900_000);
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(9_600_000);
  });
});
