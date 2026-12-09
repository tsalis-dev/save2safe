import { createInMemoryTestDatabase, type TestSqlDatabase } from './test-sqlite-adapter';
import { CURRENT_SCHEMA_VERSION, migrateDatabase } from './migrations';
import { seedInitialData } from './seed';

describe('SQLite migrations and initial seed', () => {
  let db: TestSqlDatabase;

  beforeEach(() => {
    db = createInMemoryTestDatabase();
  });

  afterEach(() => {
    db.close();
  });

  it('creates all 10 tables from ARCHITECTURE.md and sets PRAGMA user_version', async () => {
    await migrateDatabase(db);

    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );
    const tableNames = tables.map((t) => t.name);

    expect(tableNames).toEqual([
      'app_settings',
      'budgets',
      'categories',
      'debt_payments',
      'debts',
      'recurring_templates',
      'savings_entries',
      'savings_goals',
      'transactions',
      'wallets',
    ]);

    const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(versionRow?.user_version).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('is idempotent when migrateDatabase is run multiple times', async () => {
    await migrateDatabase(db);
    await migrateDatabase(db);

    const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(versionRow?.user_version).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('throws when database schema version is newer than app supports', async () => {
    await db.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION + 1}`);
    await expect(migrateDatabase(db)).rejects.toThrow();
  });

  it('seeds 18 default Indonesian categories and default settings idempotently', async () => {
    await migrateDatabase(db);
    await seedInitialData(db);
    await seedInitialData(db);

    const categories = await db.getAllAsync<{ id: string; kind: string }>(
      'SELECT id, kind FROM categories'
    );
    expect(categories).toHaveLength(18);
    expect(categories.filter((c) => c.kind === 'expense')).toHaveLength(12);
    expect(categories.filter((c) => c.kind === 'income')).toHaveLength(6);

    const cycleSetting = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'cycle_start_day'"
    );
    expect(cycleSetting?.value).toBe('1');
  });
});
