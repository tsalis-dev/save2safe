import type {
  Category,
  CategoryKind,
  SqlBindValue,
  SqlDatabase,
  TransactionRecord,
  TransactionType,
  Wallet,
  WalletType,
} from '@/db/types';
import { getWalletById } from '@/services/ledger-service';

export interface UpdateWalletPatch {
  name?: string;
  type?: WalletType;
  icon?: string;
  color?: string;
  includeInTotal?: boolean;
  sortOrder?: number;
}

export interface WalletWithSummary extends Wallet {
  cycleIncome: number;
  cycleExpense: number;
  cycleDelta: number;
}

export interface WalletsOverviewSummary {
  wallets: WalletWithSummary[];
  totalActiveBalance: number;
  totalSeparateBalance: number;
  activeCount: number;
  separateCount: number;
}

export interface CreateCategoryInput {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  sortOrder?: number;
}

export interface UpdateCategoryPatch {
  name?: string;
  icon?: string;
  color?: string;
  sortOrder?: number;
}

export interface TransactionQueryFilter {
  search?: string;
  type?: TransactionType | 'all';
  walletId?: string;
  categoryId?: string;
  hasReceiptOnly?: boolean;
  startDate?: string;
  endDate?: string;
  limit?: number;
}

export interface TransactionListItem extends TransactionRecord {
  adjustment_sign: number;
  wallet_name: string;
  wallet_icon: string;
  wallet_color: string;
  to_wallet_name: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
}

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Tunai',
  bank: 'Bank',
  ewallet: 'E-Wallet',
  savings: 'Tabungan',
};

export function getDefaultWalletIcon(type: WalletType): string {
  switch (type) {
    case 'cash':
      return 'wallet';
    case 'bank':
      return 'bank';
    case 'ewallet':
      return 'ewallet';
    case 'savings':
      return 'safe_shield';
  }
}

export async function updateWallet(
  db: SqlDatabase,
  walletId: string,
  patch: UpdateWalletPatch
): Promise<Wallet> {
  const existing = await getWalletById(db, walletId);
  if (!existing) {
    throw new Error(`Dompet tidak ditemukan: ${walletId}`);
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('Nama dompet tidak boleh kosong');
  }

  const nextType = patch.type ?? existing.type;
  const nextIcon = patch.icon ?? existing.icon;
  const nextColor = patch.color ?? existing.color;
  const nextInclude =
    patch.includeInTotal !== undefined
      ? patch.includeInTotal
        ? 1
        : 0
      : existing.include_in_total;
  const nextSort = patch.sortOrder ?? existing.sort_order;
  const now = new Date().toISOString();

  await db.runAsync(
    `UPDATE wallets
     SET name = ?, type = ?, icon = ?, color = ?, include_in_total = ?, sort_order = ?, updated_at = ?
     WHERE id = ?`,
    nextName,
    nextType,
    nextIcon,
    nextColor,
    nextInclude,
    nextSort,
    now,
    walletId
  );

  const updated = await getWalletById(db, walletId);
  if (!updated) {
    throw new Error('Gagal membaca dompet setelah diperbarui');
  }
  return updated;
}

export async function archiveWallet(
  db: SqlDatabase,
  walletId: string,
  archived: boolean
): Promise<void> {
  const now = new Date().toISOString();
  const res = await db.runAsync(
    `UPDATE wallets SET is_archived = ?, updated_at = ? WHERE id = ?`,
    archived ? 1 : 0,
    now,
    walletId
  );
  if (res.changes === 0) {
    throw new Error(`Dompet tidak ditemukan: ${walletId}`);
  }
}

export async function listWalletsWithSummary(
  db: SqlDatabase,
  cycleStartIso: string,
  cycleEndIso: string
): Promise<WalletsOverviewSummary> {
  const startPrefix = `${cycleStartIso.slice(0, 10)}T00:00:00.000Z`;
  const endPrefix = `${cycleEndIso.slice(0, 10)}T23:59:59.999Z`;

  const wallets = await db.getAllAsync<Wallet>(
    'SELECT * FROM wallets WHERE is_archived = 0 ORDER BY sort_order ASC, created_at ASC'
  );

  const cycleRows = await db.getAllAsync<{
    wallet_id: string;
    to_wallet_id: string | null;
    type: TransactionType;
    amount: number;
    transfer_fee: number;
    adjustment_sign: number;
  }>(
    `SELECT wallet_id, to_wallet_id, type, amount, transfer_fee, adjustment_sign
     FROM transactions
     WHERE transaction_date >= ? AND transaction_date <= ?`,
    startPrefix,
    endPrefix
  );

  const statsMap = new Map<string, { income: number; expense: number; delta: number }>();
  for (const w of wallets) {
    statsMap.set(w.id, { income: 0, expense: 0, delta: 0 });
  }

  for (const tx of cycleRows) {
    const src = statsMap.get(tx.wallet_id);
    if (tx.type === 'income' && src) {
      src.income += tx.amount;
      src.delta += tx.amount;
    } else if (tx.type === 'expense' && src) {
      src.expense += tx.amount;
      src.delta -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (src) {
        src.expense += tx.amount + tx.transfer_fee;
        src.delta -= tx.amount + tx.transfer_fee;
      }
      if (tx.to_wallet_id) {
        const dst = statsMap.get(tx.to_wallet_id);
        if (dst) {
          dst.income += tx.amount;
          dst.delta += tx.amount;
        }
      }
    } else if (tx.type === 'adjustment' && src) {
      const signed = tx.amount * tx.adjustment_sign;
      src.delta += signed;
      if (signed > 0) src.income += signed;
      else src.expense += Math.abs(signed);
    }
  }

  let totalActiveBalance = 0;
  let totalSeparateBalance = 0;
  let activeCount = 0;
  let separateCount = 0;

  const enriched: WalletWithSummary[] = wallets.map((w) => {
    if (w.include_in_total === 1) {
      totalActiveBalance += w.balance;
      activeCount += 1;
    } else {
      totalSeparateBalance += w.balance;
      separateCount += 1;
    }
    const st = statsMap.get(w.id) ?? { income: 0, expense: 0, delta: 0 };
    return {
      ...w,
      cycleIncome: st.income,
      cycleExpense: st.expense,
      cycleDelta: st.delta,
    };
  });

  return {
    wallets: enriched,
    totalActiveBalance,
    totalSeparateBalance,
    activeCount,
    separateCount,
  };
}

export async function listCategories(
  db: SqlDatabase,
  kind?: CategoryKind,
  includeArchived = false
): Promise<Category[]> {
  const clauses: string[] = [];
  const params: SqlBindValue[] = [];

  if (!includeArchived) {
    clauses.push('is_archived = 0');
  }
  if (kind) {
    clauses.push('kind = ?');
    params.push(kind);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.getAllAsync<Category>(
    `SELECT * FROM categories ${where} ORDER BY sort_order ASC, created_at ASC`,
    ...params
  );
}

export async function createCategory(
  db: SqlDatabase,
  input: CreateCategoryInput
): Promise<Category> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Nama kategori tidak boleh kosong');
  }
  const now = new Date().toISOString();
  const sortOrder = input.sortOrder ?? 99;

  await db.runAsync(
    `INSERT INTO categories (id, name, kind, icon, color, is_system, sort_order, is_archived, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?)`,
    input.id,
    name,
    input.kind,
    input.icon,
    input.color,
    sortOrder,
    now
  );

  const created = await db.getFirstAsync<Category>(
    'SELECT * FROM categories WHERE id = ?',
    input.id
  );
  if (!created) {
    throw new Error('Gagal membuat kategori baru');
  }
  return created;
}

export async function updateCategory(
  db: SqlDatabase,
  categoryId: string,
  patch: UpdateCategoryPatch
): Promise<Category> {
  const existing = await db.getFirstAsync<Category>(
    'SELECT * FROM categories WHERE id = ?',
    categoryId
  );
  if (!existing) {
    throw new Error(`Kategori tidak ditemukan: ${categoryId}`);
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('Nama kategori tidak boleh kosong');
  }

  await db.runAsync(
    `UPDATE categories SET name = ?, icon = ?, color = ?, sort_order = ? WHERE id = ?`,
    nextName,
    patch.icon ?? existing.icon,
    patch.color ?? existing.color,
    patch.sortOrder ?? existing.sort_order,
    categoryId
  );

  const updated = await db.getFirstAsync<Category>(
    'SELECT * FROM categories WHERE id = ?',
    categoryId
  );
  if (!updated) {
    throw new Error('Gagal membaca kategori setelah diperbarui');
  }
  return updated;
}

export async function archiveCategory(
  db: SqlDatabase,
  categoryId: string,
  archived: boolean
): Promise<void> {
  const res = await db.runAsync(
    'UPDATE categories SET is_archived = ? WHERE id = ?',
    archived ? 1 : 0,
    categoryId
  );
  if (res.changes === 0) {
    throw new Error(`Kategori tidak ditemukan: ${categoryId}`);
  }
}

const TRANSACTION_SELECT_BASE = `
  SELECT
    t.*,
    w.name AS wallet_name,
    w.icon AS wallet_icon,
    w.color AS wallet_color,
    tw.name AS to_wallet_name,
    c.name AS category_name,
    c.icon AS category_icon,
    c.color AS category_color
  FROM transactions t
  JOIN wallets w ON w.id = t.wallet_id
  LEFT JOIN wallets tw ON tw.id = t.to_wallet_id
  LEFT JOIN categories c ON c.id = t.category_id
`;

export async function queryTransactions(
  db: SqlDatabase,
  filter: TransactionQueryFilter
): Promise<TransactionListItem[]> {
  const clauses: string[] = [];
  const params: SqlBindValue[] = [];

  if (filter.type && filter.type !== 'all') {
    clauses.push('t.type = ?');
    params.push(filter.type);
  }

  if (filter.walletId) {
    clauses.push('(t.wallet_id = ? OR t.to_wallet_id = ?)');
    params.push(filter.walletId, filter.walletId);
  }

  if (filter.categoryId) {
    clauses.push('t.category_id = ?');
    params.push(filter.categoryId);
  }

  if (filter.hasReceiptOnly) {
    clauses.push("t.receipt_uri IS NOT NULL AND t.receipt_uri != ''");
  }

  if (filter.startDate) {
    clauses.push('t.transaction_date >= ?');
    params.push(`${filter.startDate.slice(0, 10)}T00:00:00.000Z`);
  }

  if (filter.endDate) {
    clauses.push('t.transaction_date <= ?');
    params.push(`${filter.endDate.slice(0, 10)}T23:59:59.999Z`);
  }

  if (filter.search && filter.search.trim().length > 0) {
    const pattern = `%${filter.search.trim().toLowerCase()}%`;
    clauses.push(
      `(LOWER(COALESCE(t.note, '')) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ? OR LOWER(w.name) LIKE ? OR LOWER(COALESCE(tw.name, '')) LIKE ?)`
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const limitClause = filter.limit && filter.limit > 0 ? `LIMIT ${Math.floor(filter.limit)}` : '';

  return db.getAllAsync<TransactionListItem>(
    `${TRANSACTION_SELECT_BASE}
     ${where}
     ORDER BY t.transaction_date DESC, t.created_at DESC
     ${limitClause}`,
    ...params
  );
}

export async function getTransactionDetailById(
  db: SqlDatabase,
  transactionId: string
): Promise<TransactionListItem | null> {
  return db.getFirstAsync<TransactionListItem>(
    `${TRANSACTION_SELECT_BASE} WHERE t.id = ?`,
    transactionId
  );
}

export async function getAppSetting(
  db: SqlDatabase,
  key: string
): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    key
  );
  return row?.value ?? null;
}

export async function setAppSetting(
  db: SqlDatabase,
  key: string,
  value: string
): Promise<void> {
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value
  );
}
