import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { createWallet, getWalletById } from '@/services/ledger-service';
import {
  advanceNextDueDate,
  confirmRecurringTemplate,
  createRecurringTemplate,
  deleteRecurringTemplate,
  listRecurringTemplates,
  processAutoRecordRecurring,
  skipRecurringTemplate,
  updateRecurringTemplate,
} from '@/services/recurring-service';

describe('recurring-service (TDD)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
    await createWallet(db, {
      id: 'w-bank',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 5_000_000,
      icon: 'bank',
      color: '#248AF0',
    });
  });

  afterEach(() => {
    db.close();
  });

  describe('advanceNextDueDate', () => {
    it('advances daily, weekly, monthly (clamping short months), and yearly cleanly', () => {
      expect(advanceNextDueDate('2026-12-10', 'daily', null)).toBe('2026-12-11');
      expect(advanceNextDueDate('2026-12-10', 'weekly', null)).toBe('2026-12-17');
      expect(advanceNextDueDate('2026-01-31', 'monthly', 31)).toBe('2026-02-28');
      expect(advanceNextDueDate('2026-02-28', 'monthly', 31)).toBe('2026-03-31');
      expect(advanceNextDueDate('2026-12-15', 'yearly', 15)).toBe('2027-12-15');
    });
  });

  it('supports default Confirm 1-Click mode with editable override amount and advances next due date', async () => {
    await createRecurringTemplate(db, {
      id: 'rec-pln',
      title: 'Tagihan Listrik PLN',
      type: 'expense',
      amount: 350_000,
      walletId: 'w-bank',
      categoryId: 'cat-exp-listrik',
      frequency: 'monthly',
      dayOfMonth: 11,
      autoRecord: false,
      nextDueDate: '2026-12-11',
      reminderDaysBefore: 1,
    });

    // On Dec 10 (H-1), PLN is due tomorrow -> appears in due/upcoming list!
    const allDec10 = await listRecurringTemplates(db, '2026-12-10');
    expect(allDec10.dueForConfirm).toHaveLength(1);
    expect(allDec10.dueForConfirm[0].id).toBe('rec-pln');

    // Confirm with edited actual amount Rp 385.000
    const res = await confirmRecurringTemplate(db, 'rec-pln', {
      transactionId: 'tx-pln-dec',
      overrideAmount: 385_000,
      transactionDate: '2026-12-10T09:00:00.000Z',
    });

    expect(res.transaction.amount).toBe(385_000);
    expect(res.transaction.source_type).toBe('recurring');
    expect(res.transaction.source_ref_id).toBe('rec-pln');
    expect(res.nextDueDate).toBe('2027-01-11');

    const wallet = await getWalletById(db, 'w-bank');
    expect(wallet?.balance).toBe(4_615_000);

    // No longer due on Dec 10
    const afterConfirm = await listRecurringTemplates(db, '2026-12-10');
    expect(afterConfirm.dueForConfirm).toHaveLength(0);
    expect(afterConfirm.upcoming).toHaveLength(1);
  });

  it('auto-records due templates when auto_record = 1 without touching confirm-mode templates', async () => {
    await createRecurringTemplate(db, {
      id: 'rec-wifi',
      title: 'WiFi IndiHome',
      type: 'expense',
      amount: 320_000,
      walletId: 'w-bank',
      categoryId: 'cat-exp-internet',
      frequency: 'monthly',
      dayOfMonth: 5,
      autoRecord: true,
      nextDueDate: '2026-12-05',
      reminderDaysBefore: 1,
    });

    await createRecurringTemplate(db, {
      id: 'rec-confirm-only',
      title: 'Iuran RT',
      type: 'expense',
      amount: 75_000,
      walletId: 'w-bank',
      categoryId: 'cat-exp-tagihan',
      frequency: 'monthly',
      dayOfMonth: 1,
      autoRecord: false,
      nextDueDate: '2026-12-01',
      reminderDaysBefore: 1,
    });

    const recordedCount = await processAutoRecordRecurring(db, '2026-12-10');
    expect(recordedCount).toBe(1);

    // Calling again on same day is 100% idempotent
    const secondRun = await processAutoRecordRecurring(db, '2026-12-10');
    expect(secondRun).toBe(0);

    const wallet = await getWalletById(db, 'w-bank');
    expect(wallet?.balance).toBe(4_680_000); // 5_000_000 - 320_000 only

    const listed = await listRecurringTemplates(db, '2026-12-10');
    expect(listed.dueForConfirm.map((r) => r.id)).toEqual(['rec-confirm-only']);
    expect(listed.upcoming.find((r) => r.id === 'rec-wifi')?.next_due_date).toBe('2027-01-05');
  });

  it('supports updating, skipping one cycle, and deleting recurring templates', async () => {
    await createRecurringTemplate(db, {
      id: 'rec-gaji',
      title: 'Gaji Bulanan',
      type: 'income',
      amount: 8_500_000,
      walletId: 'w-bank',
      categoryId: 'cat-inc-gaji',
      frequency: 'monthly',
      dayOfMonth: 25,
      autoRecord: false,
      nextDueDate: '2026-12-25',
      reminderDaysBefore: 1,
    });

    const updated = await updateRecurringTemplate(db, 'rec-gaji', {
      amount: 9_000_000,
      autoRecord: true,
    });
    expect(updated.amount).toBe(9_000_000);
    expect(updated.auto_record).toBe(1);

    const skippedTo = await skipRecurringTemplate(db, 'rec-gaji');
    expect(skippedTo).toBe('2027-01-25');

    await deleteRecurringTemplate(db, 'rec-gaji');
    const listed = await listRecurringTemplates(db, '2026-12-10');
    expect(listed.dueForConfirm).toHaveLength(0);
    expect(listed.upcoming).toHaveLength(0);
  });
});
