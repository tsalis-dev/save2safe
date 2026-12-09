import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import {
  adjustWalletBalance,
  createWallet,
  deleteTransaction,
  getCycleCashflowSummary,
  getTotalActiveBalance,
  getWalletById,
  recordTransaction,
  updateTransaction,
} from './ledger-service';

describe('ledger-service (atomic SQLite financial operations)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
  });

  afterEach(() => {
    db.close();
  });

  it('creates wallets with integer Rupiah balance and calculates total active balance', async () => {
    const w1 = await createWallet(db, {
      id: 'w-tunai',
      name: 'Tunai Dapur',
      type: 'cash',
      initialBalance: 2450000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });
    const w2 = await createWallet(db, {
      id: 'w-darurat',
      name: 'Dana Darurat',
      type: 'savings',
      initialBalance: 3500000,
      icon: 'safe_shield',
      color: '#EE731E',
      includeInTotal: false,
    });

    expect(w1.balance).toBe(2450000);
    expect(w2.balance).toBe(3500000);
    expect(await getTotalActiveBalance(db)).toBe(2450000);
  });

  it('records expense and income atomically and keeps wallet balance synchronized', async () => {
    await createWallet(db, {
      id: 'w-bca',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 1000000,
      icon: 'bank',
      color: '#248AF0',
      includeInTotal: true,
    });

    await recordTransaction(db, {
      id: 'tx-in-1',
      type: 'income',
      amount: 8500000,
      walletId: 'w-bca',
      categoryId: 'cat-inc-gaji',
      note: 'Gaji Desember',
      transactionDate: '2026-12-05T08:00:00.000Z',
    });

    await recordTransaction(db, {
      id: 'tx-out-1',
      type: 'expense',
      amount: 185000,
      walletId: 'w-bca',
      categoryId: 'cat-exp-dapur',
      note: 'Belanja Sayur',
      receiptUri: 'receipts/rcp_001.jpg',
      transactionDate: '2026-12-10T08:15:00.000Z',
    });

    const wallet = await getWalletById(db, 'w-bca');
    expect(wallet?.balance).toBe(9315000);
  });

  it('records inter-wallet transfer with admin fee atomically and excludes transfer principal from spending summary', async () => {
    await createWallet(db, {
      id: 'w-bca',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 8200000,
      icon: 'bank',
      color: '#248AF0',
      includeInTotal: true,
    });
    await createWallet(db, {
      id: 'w-tunai',
      name: 'Tunai Dapur',
      type: 'cash',
      initialBalance: 500000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });

    await recordTransaction(db, {
      id: 'tx-trf-1',
      type: 'transfer',
      amount: 1500000,
      transferFee: 2500,
      walletId: 'w-bca',
      toWalletId: 'w-tunai',
      note: 'Isi uang dapur',
      transactionDate: '2026-12-06T09:00:00.000Z',
    });

    expect((await getWalletById(db, 'w-bca'))?.balance).toBe(6697500);
    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(2000000);
    expect(await getTotalActiveBalance(db)).toBe(8697500);

    const summary = await getCycleCashflowSummary(db, '2026-12-01', '2026-12-31');
    expect(summary).toEqual({
      totalIncome: 0,
      totalExpense: 2500, // Only admin fee counts as expense!
      netCashflow: -2500,
    });
  });

  it('rejects transfer to the exact same wallet or non-integer amounts', async () => {
    await createWallet(db, {
      id: 'w-bca',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 1000000,
      icon: 'bank',
      color: '#248AF0',
      includeInTotal: true,
    });

    await expect(
      recordTransaction(db, {
        id: 'tx-bad-1',
        type: 'transfer',
        amount: 100000,
        walletId: 'w-bca',
        toWalletId: 'w-bca',
        transactionDate: '2026-12-10T10:00:00.000Z',
      })
    ).rejects.toThrow();

    await expect(
      recordTransaction(db, {
        id: 'tx-bad-2',
        type: 'expense',
        amount: 12500.5,
        walletId: 'w-bca',
        categoryId: 'cat-exp-dapur',
        transactionDate: '2026-12-10T10:00:00.000Z',
      })
    ).rejects.toThrow();

    // Balance must remain completely untouched
    expect((await getWalletById(db, 'w-bca'))?.balance).toBe(1000000);
  });

  it('updates an existing transaction atomically (even when switching wallet and amount)', async () => {
    await createWallet(db, {
      id: 'w-tunai',
      name: 'Tunai',
      type: 'cash',
      initialBalance: 500000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });
    await createWallet(db, {
      id: 'w-gopay',
      name: 'GoPay',
      type: 'ewallet',
      initialBalance: 300000,
      icon: 'phone',
      color: '#12A569',
      includeInTotal: true,
    });

    await recordTransaction(db, {
      id: 'tx-1',
      type: 'expense',
      amount: 100000,
      walletId: 'w-tunai',
      categoryId: 'cat-exp-dapur',
      transactionDate: '2026-12-10T10:00:00.000Z',
    });

    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(400000);

    await updateTransaction(db, 'tx-1', {
      amount: 150000,
      walletId: 'w-gopay',
      note: 'Ternyata bayar pakai GoPay',
    });

    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(500000);
    expect((await getWalletById(db, 'w-gopay'))?.balance).toBe(150000);
  });

  it('deletes transaction atomically, restores wallet balance, and returns receiptUri for file cleanup', async () => {
    await createWallet(db, {
      id: 'w-tunai',
      name: 'Tunai',
      type: 'cash',
      initialBalance: 500000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });

    await recordTransaction(db, {
      id: 'tx-del-1',
      type: 'expense',
      amount: 75000,
      walletId: 'w-tunai',
      categoryId: 'cat-exp-dapur',
      receiptUri: 'receipts/rcp_delete_me.jpg',
      transactionDate: '2026-12-10T11:00:00.000Z',
    });

    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(425000);

    const { deletedReceiptUri } = await deleteTransaction(db, 'tx-del-1');
    expect(deletedReceiptUri).toBe('receipts/rcp_delete_me.jpg');
    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(500000);
  });

  it('adjusts wallet balance directly and logs an adjustment transaction', async () => {
    await createWallet(db, {
      id: 'w-tunai',
      name: 'Tunai',
      type: 'cash',
      initialBalance: 500000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });

    const tx = await adjustWalletBalance(db, {
      id: 'tx-adj-1',
      walletId: 'w-tunai',
      targetBalance: 465000,
      note: 'Selisih uang kembalian',
      transactionDate: '2026-12-10T12:00:00.000Z',
    });

    expect(tx?.type).toBe('adjustment');
    expect(tx?.amount).toBe(35000);
    expect((await getWalletById(db, 'w-tunai'))?.balance).toBe(465000);
  });
});
