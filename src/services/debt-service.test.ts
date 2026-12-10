import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { createWallet, getWalletById } from '@/services/ledger-service';
import {
  createDebt,
  deleteDebt,
  deleteDebtPayment,
  getDebtDetail,
  listDebtsOverview,
  recordDebtPayment,
} from '@/services/debt-service';

describe('debt-service (TDD)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
    await createWallet(db, {
      id: 'w-bank',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 8_000_000,
      icon: 'bank',
      color: '#248AF0',
    });
  });

  afterEach(() => {
    db.close();
  });

  it('tracks payable installments linked to wallet, marks paid at zero, and supports payment reversal', async () => {
    await createDebt(db, {
      id: 'debt-motor',
      kind: 'payable',
      personName: 'Leasing FIF',
      title: 'Cicilan Motor',
      totalAmount: 1_400_000,
      dueDate: '2026-12-15',
      note: 'Sisa 2 bulan',
    });

    // Pay first installment Rp 700.000
    const p1 = await recordDebtPayment(db, {
      paymentId: 'dp-1',
      transactionId: 'tx-dp-1',
      debtId: 'debt-motor',
      walletId: 'w-bank',
      amount: 700_000,
      note: 'Cicilan bulan Nov',
      paymentDate: '2026-12-10T08:00:00.000Z',
    });

    expect(p1.debt.remaining_amount).toBe(700_000);
    expect(p1.debt.status).toBe('ongoing');
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(7_300_000);

    // Reject overpayment
    await expect(
      recordDebtPayment(db, {
        paymentId: 'dp-over',
        transactionId: 'tx-dp-over',
        debtId: 'debt-motor',
        walletId: 'w-bank',
        amount: 800_000,
        paymentDate: '2026-12-11T08:00:00.000Z',
      })
    ).rejects.toThrow();

    // Final installment Rp 700.000 -> auto marks as paid
    const p2 = await recordDebtPayment(db, {
      paymentId: 'dp-2',
      transactionId: 'tx-dp-2',
      debtId: 'debt-motor',
      walletId: 'w-bank',
      amount: 700_000,
      note: 'Pelunasan',
      paymentDate: '2026-12-15T08:00:00.000Z',
    });

    expect(p2.debt.remaining_amount).toBe(0);
    expect(p2.debt.status).toBe('paid');
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(6_600_000);

    // Undo second payment -> wallet refunded & status returns to ongoing
    await deleteDebtPayment(db, 'dp-2');
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(7_300_000);
    const detail = await getDebtDetail(db, 'debt-motor');
    expect(detail?.debt.remaining_amount).toBe(700_000);
    expect(detail?.debt.status).toBe('ongoing');
    expect(detail?.payments).toHaveLength(1);
  });

  it('tracks receivables (orang pinjam) by adding repayments back to wallet', async () => {
    await createDebt(db, {
      id: 'rec-andi',
      kind: 'receivable',
      personName: 'Mas Andi',
      title: 'Pinjaman Modal Usaha',
      totalAmount: 2_000_000,
      dueDate: '2026-12-28',
      initialWalletId: 'w-bank',
      initialTransactionId: 'tx-lend-andi',
      initialDate: '2026-12-01T08:00:00.000Z',
    });

    // Lending out 2jt reduced BCA Gaji from 8jt -> 6jt
    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(6_000_000);

    // Mas Andi repays 750rb -> BCA Gaji increases to 6.75jt
    await recordDebtPayment(db, {
      paymentId: 'dp-r1',
      transactionId: 'tx-dp-r1',
      debtId: 'rec-andi',
      walletId: 'w-bank',
      amount: 750_000,
      paymentDate: '2026-12-10T09:00:00.000Z',
    });

    expect((await getWalletById(db, 'w-bank'))?.balance).toBe(6_750_000);

    const overview = await listDebtsOverview(db);
    expect(overview.totalReceivableRemaining).toBe(1_250_000);
    expect(overview.receivableCount).toBe(1);
    expect(overview.ongoingDebts[0].progressPercent).toBe(38);

    await deleteDebt(db, 'rec-andi');
    const afterDel = await listDebtsOverview(db);
    expect(afterDel.ongoingDebts).toHaveLength(0);
  });
});
