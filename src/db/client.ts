import type { SQLiteDatabase } from 'expo-sqlite';
import { migrateDatabase } from './migrations';
import { seedInitialData } from './seed';
import type { SqlDatabase } from './types';

export const DATABASE_NAME = 'save2safe.db';

/**
 * Initializes the local save2safe.db SQLite database on app startup.
 * Pass this stable function directly into <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>.
 */
export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  const adapter = db as unknown as SqlDatabase;
  await migrateDatabase(adapter);
  await seedInitialData(adapter);
}
