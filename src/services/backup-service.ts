import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  backupDatabaseAsync,
  deserializeDatabaseAsync,
  type SQLiteDatabase,
} from 'expo-sqlite';
import { CURRENT_SCHEMA_VERSION, migrateDatabase } from '@/db/migrations';
import { seedInitialData } from '@/db/seed';
import {
  buildBackupZipBytes,
  extractFileNameFromUri,
  parseAndValidateBackupZip,
  type BackupReceiptFile,
} from '@/services/backup-archive';
import { listDebtsOverview } from '@/services/debt-service';
import {
  scheduleDebtDueNotification,
  scheduleRecurringNotification,
} from '@/services/notification-service';
import { listRecurringTemplates } from '@/services/recurring-service';
import { setAppSetting } from '@/services/wallet-category-service';
import { toLocalDateKey } from '@/utils/date-format';

export interface BackupCreateResult {
  fileName: string;
  fileUri: string;
  sizeBytes: number;
  receiptCount: number;
  shared: boolean;
}

export interface BackupRestoreResult {
  restoredAt: string;
  backupCreatedAt: string;
  receiptCount: number;
  walletCount: number;
  transactionCount: number;
}

function getReceiptsDir(): Directory {
  const dir = new Directory(Paths.document, 'receipts');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function buildBackupZipFileName(now: Date = new Date()): string {
  const ymd = toLocalDateKey(now.toISOString());
  return `save2safe-backup-${ymd}.zip`;
}

/**
 * Creates a full offline backup `.zip` containing:
 * - `manifest.json`
 * - `save2safe.db` (consistent binary snapshot via `db.serializeAsync()`)
 * - `receipts/<file>.jpg` (all local compressed receipt photos)
 * Then opens the Android Share Sheet so user can save to Google Drive / WhatsApp / Downloads.
 */
export async function createAndShareBackup(
  db: SQLiteDatabase
): Promise<BackupCreateResult> {
  // Flush WAL frames cleanly before serializing
  try {
    await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore if WAL is already clean
  }

  const dbBytes = await db.serializeAsync();

  const receiptsDir = getReceiptsDir();
  const receipts: BackupReceiptFile[] = [];

  for (const entry of receiptsDir.list()) {
    if (entry instanceof File) {
      const safeName = extractFileNameFromUri(entry.name || entry.uri);
      if (!safeName) continue;
      try {
        const bytes = await entry.bytes();
        if (bytes.byteLength > 0) {
          receipts.push({ fileName: safeName, bytes });
        }
      } catch {
        // Skip unreadable temporary file
      }
    }
  }

  const now = new Date();
  const zipBytes = await buildBackupZipBytes({
    dbBytes,
    receipts,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: '1.0.0',
    createdAt: now.toISOString(),
  });

  const fileName = buildBackupZipFileName(now);
  const zipFile = new File(Paths.cache, fileName);
  zipFile.create({ overwrite: true });
  zipFile.write(zipBytes);

  await setAppSetting(db, 'last_backup_at', now.toISOString());

  let shared = false;
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(zipFile.uri, {
      mimeType: 'application/zip',
      dialogTitle: 'Simpan Backup save2safe (.zip)',
      UTI: 'public.zip-archive',
    });
    shared = true;
  }

  return {
    fileName,
    fileUri: zipFile.uri,
    sizeBytes: zipBytes.byteLength,
    receiptCount: receipts.length,
    shared,
  };
}

/**
 * Safely picks and restores a `save2safe-backup-*.zip` file:
 * 1. Validates zip structure, `manifest.json`, and SQLite magic header.
 * 2. Deserializes into an in-memory staging SQLite DB and verifies `PRAGMA integrity_check`
 *    plus presence of core save2safe tables BEFORE touching live data.
 * 3. Atomically copies validated DB into the active `SQLiteDatabase` via SQLite Online Backup API.
 * 4. Restores all `receipts/` files and rebases `transactions.receipt_uri` to the current device's
 *    `Paths.document/receipts/` directory so receipts work seamlessly when switching phones.
 * 5. Reschedules all active local recurring & debt reminders.
 */
export async function pickAndRestoreBackup(
  db: SQLiteDatabase
): Promise<BackupRestoreResult | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets?.[0]) {
    return null;
  }

  const asset = picked.assets[0];
  const zipFile = new File(asset.uri);
  const zipBytes = await zipFile.bytes();

  // 1. Validate zip + manifest + SQLite header
  const parsed = await parseAndValidateBackupZip(zipBytes, CURRENT_SCHEMA_VERSION);

  // 2. Validate real SQLite integrity & schema in memory BEFORE touching live database
  const stagedDb = await deserializeDatabaseAsync(parsed.dbBytes);
  try {
    const integrity = await stagedDb.getFirstAsync<{ integrity_check: string }>(
      'PRAGMA integrity_check'
    );
    if (!integrity || integrity.integrity_check.toLowerCase() !== 'ok') {
      throw new Error('Pemeriksaan integritas database gagal. File backup mungkin korup.');
    }

    const tables = await stagedDb.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('wallets', 'categories', 'transactions')"
    );
    if (tables.length < 3) {
      throw new Error('Struktur tabel save2safe di dalam file backup tidak lengkap.');
    }

    // 3. Safe atomic online backup from validated staging DB into active live DB
    await backupDatabaseAsync({
      sourceDatabase: stagedDb,
      destDatabase: db,
    });
  } finally {
    await stagedDb.closeAsync().catch(() => {});
  }

  // Ensure WAL & FK pragmas + forward migrations + seed safety
  await migrateDatabase(db);
  await seedInitialData(db);

  // 4. Replace local receipts directory cleanly & rebase receipt URIs for this device
  const receiptsDir = getReceiptsDir();
  for (const existing of receiptsDir.list()) {
    try {
      existing.delete();
    } catch {
      // Ignore cleanup errors
    }
  }

  const restoredFiles = new Map<string, string>();
  for (const rcp of parsed.receipts) {
    const outFile = new File(receiptsDir, rcp.fileName);
    outFile.create({ overwrite: true });
    outFile.write(rcp.bytes);
    restoredFiles.set(rcp.fileName, outFile.uri);
  }

  const txWithReceipts = await db.getAllAsync<{ id: string; receipt_uri: string }>(
    "SELECT id, receipt_uri FROM transactions WHERE receipt_uri IS NOT NULL AND receipt_uri != ''"
  );

  if (txWithReceipts.length > 0) {
    await db.withTransactionAsync(async () => {
      for (const row of txWithReceipts) {
        const baseName = extractFileNameFromUri(row.receipt_uri);
        const rebasedUri = baseName ? restoredFiles.get(baseName) ?? null : null;
        await db.runAsync(
          'UPDATE transactions SET receipt_uri = ? WHERE id = ?',
          rebasedUri,
          row.id
        );
      }
    });
  }

  // 5. Reschedule all local notifications for restored recurring rules & ongoing debts
  const todayYmd = toLocalDateKey(new Date().toISOString());
  try {
    const [rec, debts] = await Promise.all([
      listRecurringTemplates(db, todayYmd),
      listDebtsOverview(db),
    ]);
    for (const tpl of [...rec.dueForConfirm, ...rec.upcoming]) {
      if (tpl.reminder_days_before > 0) {
        await scheduleRecurringNotification(tpl);
      }
    }
    for (const d of debts.ongoingDebts) {
      await scheduleDebtDueNotification(d);
    }
  } catch {
    // Do not fail restore if notification permissions are declined
  }

  const [walRow, txRow] = await Promise.all([
    db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM wallets WHERE is_archived = 0'),
    db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM transactions'),
  ]);

  return {
    restoredAt: new Date().toISOString(),
    backupCreatedAt: parsed.manifest.createdAt,
    receiptCount: parsed.receipts.length,
    walletCount: walRow?.c ?? 0,
    transactionCount: txRow?.c ?? 0,
  };
}
