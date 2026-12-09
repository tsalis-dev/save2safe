import { migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import { createInMemoryTestDatabase, type TestSqlDatabase } from '@/db/test-sqlite-adapter';
import { createWallet, recordTransaction } from '@/services/ledger-service';
import {
  archiveCategory,
  archiveWallet,
  createCategory,
  getAppSetting,
  getTransactionDetailById,
  listCategories,
  listWalletsWithSummary,
  queryTransactions,
  setAppSetting,
  updateCategory,
  updateWallet,
} from '@/services/wallet-category-service';

describe('wallet-category-service (real SQLite)', () => {
  let db: TestSqlDatabase;

  beforeEach(async () => {
    db = createInMemoryTestDatabase();
    await migrateDatabase(db);
    await seedInitialData(db);
  });

  afterEach(() => {
    db.close();
  });

  it('updates wallet metadata without changing balance and supports archiving', async () => {
    await createWallet(db, {
      id: 'w-cash',
      name: 'Tunai',
      type: 'cash',
      initialBalance: 500_000,
      icon: 'wallet',
      color: '#7C5CFA',
      includeInTotal: true,
    });

    const updated = await updateWallet(db, 'w-cash', {
      name: 'Tunai Dapur',
      type: 'cash',
      color: '#12A569',
      includeInTotal: false,
    });

    expect(updated.name).toBe('Tunai Dapur');
    expect(updated.color).toBe('#12A569');
    expect(updated.include_in_total).toBe(0);
    expect(updated.balance).toBe(500_000);

    await archiveWallet(db, 'w-cash', true);
    const summary = await listWalletsWithSummary(db, '2026-12-01', '2026-12-31');
    expect(summary.wallets).toHaveLength(0);
    expect(summary.totalActiveBalance).toBe(0);
    expect(summary.totalSeparateBalance).toBe(0);
  });

  it('computes per-wallet cycle net delta and splits active vs separate vault totals', async () => {
    await createWallet(db, {
      id: 'w-bank',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 1_000_000,
      icon: 'bank',
      color: '#248AF0',
      includeInTotal: true,
      sortOrder: 1,
    });
    await createWallet(db, {
      id: 'w-vault',
      name: 'Dana Darurat',
      type: 'savings',
      initialBalance: 3_000_000,
      icon: 'safe_shield',
      color: '#EE731E',
      includeInTotal: false,
      sortOrder: 2,
    });

    await recordTransaction(db, {
      id: 'tx-inc',
      type: 'income',
      amount: 5_000_000,
      walletId: 'w-bank',
      categoryId: 'cat-inc-gaji',
      transactionDate: '2026-12-05T08:00:00.000Z',
    });
    await recordTransaction(db, {
      id: 'tx-trf',
      type: 'transfer',
      amount: 500_000,
      transferFee: 2_500,
      walletId: 'w-bank',
      toWalletId: 'w-vault',
      transactionDate: '2026-12-06T09:00:00.000Z',
    });

    const summary = await listWalletsWithSummary(db, '2026-12-01', '2026-12-31');
    expect(summary.totalActiveBalance).toBe(5_497_500);
    expect(summary.totalSeparateBalance).toBe(3_500_000);

    const bank = summary.wallets.find((w) => w.id === 'w-bank')!;
    const vault = summary.wallets.find((w) => w.id === 'w-vault')!;
    expect(bank.cycleDelta).toBe(4_497_500); // +5_000_000 - 502_500
    expect(vault.cycleDelta).toBe(500_000); // +500_000 incoming transfer
  });

  it('creates, updates, lists, and archives custom categories', async () => {
    const initialExpense = await listCategories(db, 'expense');
    expect(initialExpense).toHaveLength(12);

    const created = await createCategory(db, {
      id: 'cat-custom-hobi',
      name: 'Hobi & Buku',
      kind: 'expense',
      icon: 'snacks',
      color: '#7C5CFA',
    });
    expect(created.is_system).toBe(0);

    const edited = await updateCategory(db, 'cat-custom-hobi', {
      name: 'Buku & Kursus',
      icon: 'bank',
      color: '#248AF0',
    });
    expect(edited.name).toBe('Buku & Kursus');
    expect(edited.icon).toBe('bank');

    await archiveCategory(db, 'cat-custom-hobi', true);
    const activeExpense = await listCategories(db, 'expense');
    expect(activeExpense.find((c) => c.id === 'cat-custom-hobi')).toBeUndefined();
  });

  it('queries transaction history with search, type, wallet, receipt, and date filters', async () => {
    await createWallet(db, {
      id: 'w-cash',
      name: 'Tunai Dapur',
      type: 'cash',
      initialBalance: 1_000_000,
      icon: 'wallet',
      color: '#7C5CFA',
    });
    await createWallet(db, {
      id: 'w-bank',
      name: 'BCA Gaji',
      type: 'bank',
      initialBalance: 5_000_000,
      icon: 'bank',
      color: '#248AF0',
    });

    await recordTransaction(db, {
      id: 'tx-1',
      type: 'expense',
      amount: 185_000,
      walletId: 'w-cash',
      categoryId: 'cat-exp-dapur',
      note: 'Belanja sayur dan beras',
      receiptUri: 'file:///receipts/rcp_1.jpg',
      transactionDate: '2026-12-10T08:15:00.000Z',
    });
    await recordTransaction(db, {
      id: 'tx-2',
      type: 'income',
      amount: 8_500_000,
      walletId: 'w-bank',
      categoryId: 'cat-inc-gaji',
      note: 'Gaji Desember',
      transactionDate: '2026-12-05T08:00:00.000Z',
    });
    await recordTransaction(db, {
      id: 'tx-3',
      type: 'transfer',
      amount: 500_000,
      transferFee: 0,
      walletId: 'w-bank',
      toWalletId: 'w-cash',
      note: 'Isi dompet dapur',
      transactionDate: '2026-12-08T10:00:00.000Z',
    });

    const all = await queryTransactions(db, {});
    expect(all.map((t) => t.id)).toEqual(['tx-1', 'tx-3', 'tx-2']);

    const withReceipt = await queryTransactions(db, { hasReceiptOnly: true });
    expect(withReceipt.map((t) => t.id)).toEqual(['tx-1']);

    const searchBeras = await queryTransactions(db, { search: 'beras' });
    expect(searchBeras.map((t) => t.id)).toEqual(['tx-1']);

    // Wallet filter includes both outgoing and incoming transfers
    const cashTxs = await queryTransactions(db, { walletId: 'w-cash' });
    expect(cashTxs.map((t) => t.id)).toEqual(['tx-1', 'tx-3']);

    const detail = await getTransactionDetailById(db, 'tx-1');
    expect(detail?.wallet_name).toBe('Tunai Dapur');
    expect(detail?.category_name).toBe('Belanja Dapur');
    expect(detail?.receipt_uri).toBe('file:///receipts/rcp_1.jpg');
  });

  it('reads and updates app settings cleanly', async () => {
    expect(await getAppSetting(db, 'hide_balance')).toBe('0');
    await setAppSetting(db, 'hide_balance', '1');
    expect(await getAppSetting(db, 'hide_balance')).toBe('1');
  });
});
