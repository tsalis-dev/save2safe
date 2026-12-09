import type { CategoryKind, SqlDatabase } from './types';

interface SeedCategory {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  sortOrder: number;
}

export const DEFAULT_CATEGORIES: readonly SeedCategory[] = [
  // 12 Default Expense Categories (Personal + Household Indonesia)
  { id: 'cat-exp-dapur', name: 'Belanja Dapur', kind: 'expense', icon: 'grocery', color: '#7C5CFA', sortOrder: 1 },
  { id: 'cat-exp-makan', name: 'Makan & Minum', kind: 'expense', icon: 'food', color: '#EE731E', sortOrder: 2 },
  { id: 'cat-exp-listrik', name: 'Listrik & Air', kind: 'expense', icon: 'electricity', color: '#C98212', sortOrder: 3 },
  { id: 'cat-exp-transport', name: 'Transportasi & Bensin', kind: 'expense', icon: 'transport', color: '#248AF0', sortOrder: 4 },
  { id: 'cat-exp-internet', name: 'Internet & Pulsa', kind: 'expense', icon: 'wifi', color: '#248AF0', sortOrder: 5 },
  { id: 'cat-exp-jajan', name: 'Jajan & Keluarga', kind: 'expense', icon: 'snacks', color: '#EE731E', sortOrder: 6 },
  { id: 'cat-exp-kesehatan', name: 'Kesehatan', kind: 'expense', icon: 'health', color: '#D64557', sortOrder: 7 },
  { id: 'cat-exp-anak', name: 'Pendidikan & Anak', kind: 'expense', icon: 'bank', color: '#7C5CFA', sortOrder: 8 },
  { id: 'cat-exp-rumah', name: 'Kebutuhan Rumah', kind: 'expense', icon: 'safe_shield', color: '#12A569', sortOrder: 9 },
  { id: 'cat-exp-tagihan', name: 'Iuran & Tagihan', kind: 'expense', icon: 'receipt', color: '#475569', sortOrder: 10 },
  { id: 'cat-exp-cicilan', name: 'Cicilan & Hutang', kind: 'expense', icon: 'debt', color: '#D64557', sortOrder: 11 },
  { id: 'cat-exp-lainnya', name: 'Pengeluaran Lainnya', kind: 'expense', icon: 'wallet', color: '#475569', sortOrder: 12 },

  // 6 Default Income Categories
  { id: 'cat-inc-gaji', name: 'Gaji Bulanan', kind: 'income', icon: 'income', color: '#12A569', sortOrder: 1 },
  { id: 'cat-inc-bonus', name: 'Bonus & THR', kind: 'income', icon: 'income', color: '#7C5CFA', sortOrder: 2 },
  { id: 'cat-inc-usaha', name: 'Hasil Sampingan', kind: 'income', icon: 'bank', color: '#248AF0', sortOrder: 3 },
  { id: 'cat-inc-pemberian', name: 'Pemberian Keluarga', kind: 'income', icon: 'safe_shield', color: '#EE731E', sortOrder: 4 },
  { id: 'cat-inc-piutang', name: 'Pelunasan Piutang', kind: 'income', icon: 'transfer', color: '#12A569', sortOrder: 5 },
  { id: 'cat-inc-lainnya', name: 'Pemasukan Lainnya', kind: 'income', icon: 'wallet', color: '#475569', sortOrder: 6 },
];

export const DEFAULT_SETTINGS: Record<string, string> = {
  cycle_start_day: '1',
  backup_reminder_days: '7',
  hide_balance: '0',
};

export async function seedInitialData(db: SqlDatabase): Promise<void> {
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const cat of DEFAULT_CATEGORIES) {
      await db.runAsync(
        `INSERT OR IGNORE INTO categories (id, name, kind, icon, color, is_system, sort_order, is_archived, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, 0, ?)`,
        cat.id,
        cat.name,
        cat.kind,
        cat.icon,
        cat.color,
        cat.sortOrder,
        now
      );
    }

    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
        key,
        value
      );
    }
  });
}
