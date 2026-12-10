import type { SqlBindValue, SqlDatabase, SqlRunResult } from './types';

// Node.js 22+ includes built-in node:sqlite (DatabaseSync).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: SqlBindValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
      get(...params: SqlBindValue[]): unknown;
      all(...params: SqlBindValue[]): unknown[];
    };
    close(): void;
  };
};

export interface TestSqlDatabase extends SqlDatabase {
  close(): void;
}

/**
 * Creates a real in-memory SQLite database backed by Node 22's native SQLite engine.
 * Used exclusively by automated tests to verify real SQL DDL, foreign keys, CHECK constraints, and atomic rollbacks.
 */
export function createInMemoryTestDatabase(): TestSqlDatabase {
  const nativeDb = new DatabaseSync(':memory:');
  let inTransaction = false;

  return {
    async execAsync(source: string): Promise<void> {
      nativeDb.exec(source);
    },
    async runAsync(source: string, ...params: SqlBindValue[]): Promise<SqlRunResult> {
      const stmt = nativeDb.prepare(source);
      const res = stmt.run(...params);
      return {
        changes: Number(res.changes),
        lastInsertRowId: Number(res.lastInsertRowid),
      };
    },
    async getFirstAsync<T>(source: string, ...params: SqlBindValue[]): Promise<T | null> {
      const stmt = nativeDb.prepare(source);
      const row = stmt.get(...params);
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, ...params: SqlBindValue[]): Promise<T[]> {
      const stmt = nativeDb.prepare(source);
      return stmt.all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>): Promise<void> {
      if (inTransaction) {
        // Match real Android expo-sqlite behavior so nested transactions are caught in tests!
        throw new Error('cannot start a transaction within a transaction');
      }
      inTransaction = true;
      nativeDb.exec('BEGIN IMMEDIATE');
      try {
        await task();
        nativeDb.exec('COMMIT');
      } catch (err) {
        nativeDb.exec('ROLLBACK');
        throw err;
      } finally {
        inTransaction = false;
      }
    },
    close(): void {
      nativeDb.close();
    },
  };
}
