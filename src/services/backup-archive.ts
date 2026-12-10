import JSZip from 'jszip';

export interface BackupManifest {
  app: 'save2safe';
  appVersion: string;
  schemaVersion: number;
  createdAt: string;
  receiptCount: number;
  dbByteLength: number;
  receiptFiles: string[];
}

export interface BackupReceiptFile {
  fileName: string;
  bytes: Uint8Array;
}

export interface BuildBackupZipInput {
  dbBytes: Uint8Array;
  receipts: BackupReceiptFile[];
  schemaVersion: number;
  appVersion: string;
  createdAt?: string;
}

export interface ParsedBackupZip {
  manifest: BackupManifest;
  dbBytes: Uint8Array;
  receipts: BackupReceiptFile[];
}

export interface BackupReminderState {
  shouldRemind: boolean;
  daysSinceLastBackup: number | null;
  statusLabel: string;
}

const SQLITE_MAGIC = 'SQLite format 3\0';

/**
 * Checks whether raw bytes begin with the official 16-byte SQLite3 file header.
 */
export function isValidSqliteHeader(bytes: Uint8Array): boolean {
  if (bytes.length < SQLITE_MAGIC.length) return false;
  for (let i = 0; i < SQLITE_MAGIC.length; i += 1) {
    if (bytes[i] !== SQLITE_MAGIC.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

/**
 * Safely extracts only the base filename from a URI or zip path (prevents path traversal).
 */
export function extractFileNameFromUri(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const normalized = raw.replace(/\\/g, '/').trim();
  if (!normalized) return null;
  const parts = normalized.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  if (!last || last === '.' || last === '..') return null;
  return last;
}

/**
 * Packs `manifest.json`, `save2safe.db`, and all `receipts/<file>` images into a standard `.zip`.
 */
export async function buildBackupZipBytes(
  input: BuildBackupZipInput
): Promise<Uint8Array> {
  if (!isValidSqliteHeader(input.dbBytes)) {
    throw new Error('Data database SQLite tidak valid untuk dibackup');
  }

  const zip = new JSZip();
  const receiptFiles: string[] = [];

  for (const rcp of input.receipts) {
    const safeName = extractFileNameFromUri(rcp.fileName);
    if (!safeName) continue;
    zip.file(`receipts/${safeName}`, rcp.bytes);
    receiptFiles.push(safeName);
  }

  const manifest: BackupManifest = {
    app: 'save2safe',
    appVersion: input.appVersion,
    schemaVersion: input.schemaVersion,
    createdAt: input.createdAt ?? new Date().toISOString(),
    receiptCount: receiptFiles.length,
    dbByteLength: input.dbBytes.byteLength,
    receiptFiles,
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('save2safe.db', input.dbBytes);

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Extracts and strictly validates a save2safe `.zip` backup BEFORE any live data is touched.
 */
export async function parseAndValidateBackupZip(
  zipBytes: Uint8Array,
  maxSupportedSchemaVersion: number
): Promise<ParsedBackupZip> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipBytes);
  } catch {
    throw new Error('File yang dipilih bukan arsip .zip yang valid atau file rusak.');
  }

  const manifestEntry = zip.file('manifest.json');
  if (!manifestEntry) {
    throw new Error('File backup tidak valid: manifest.json tidak ditemukan.');
  }

  let rawManifest: Partial<BackupManifest>;
  try {
    const text = await manifestEntry.async('string');
    rawManifest = JSON.parse(text) as Partial<BackupManifest>;
  } catch {
    throw new Error('File backup tidak valid: manifest.json rusak.');
  }

  if (rawManifest.app !== 'save2safe') {
    throw new Error('File backup ini bukan berasal dari aplikasi save2safe.');
  }

  if (
    typeof rawManifest.schemaVersion !== 'number' ||
    !Number.isInteger(rawManifest.schemaVersion) ||
    rawManifest.schemaVersion < 1
  ) {
    throw new Error('Versi skema database di manifest backup tidak valid.');
  }

  if (rawManifest.schemaVersion > maxSupportedSchemaVersion) {
    throw new Error(
      `Versi skema backup (v${rawManifest.schemaVersion}) lebih baru dari aplikasi ini (v${maxSupportedSchemaVersion}). Perbarui aplikasi terlebih dahulu.`
    );
  }

  const dbEntry = zip.file('save2safe.db');
  if (!dbEntry) {
    throw new Error('File backup tidak lengkap: save2safe.db tidak ditemukan.');
  }

  const dbBytes = await dbEntry.async('uint8array');
  if (!isValidSqliteHeader(dbBytes)) {
    throw new Error('File database save2safe.db di dalam backup rusak atau tidak valid.');
  }

  const receipts: BackupReceiptFile[] = [];
  const receiptEntries = Object.keys(zip.files).filter(
    (p) => p.startsWith('receipts/') && !zip.files[p].dir
  );

  for (const path of receiptEntries) {
    const safeName = extractFileNameFromUri(path);
    if (!safeName) continue;
    const entry = zip.file(path);
    if (!entry) continue;
    const bytes = await entry.async('uint8array');
    if (bytes.byteLength > 0) {
      receipts.push({ fileName: safeName, bytes });
    }
  }

  const manifest: BackupManifest = {
    app: 'save2safe',
    appVersion: rawManifest.appVersion ?? '1.0.0',
    schemaVersion: rawManifest.schemaVersion,
    createdAt: rawManifest.createdAt ?? '',
    receiptCount: receipts.length,
    dbByteLength: dbBytes.byteLength,
    receiptFiles: receipts.map((r) => r.fileName),
  };

  return { manifest, dbBytes, receipts };
}

/**
 * Evaluates whether to show the friendly periodic backup reminder banner on Home.
 */
export function evaluateBackupReminder(
  lastBackupAtIso: string | null,
  reminderDays: number,
  transactionCount: number,
  nowDate: Date = new Date()
): BackupReminderState {
  if (reminderDays <= 0) {
    return {
      shouldRemind: false,
      daysSinceLastBackup: null,
      statusLabel: lastBackupAtIso ? 'Pengingat nonaktif' : 'Belum pernah backup',
    };
  }

  if (!lastBackupAtIso) {
    return {
      shouldRemind: transactionCount > 0,
      daysSinceLastBackup: null,
      statusLabel: 'Belum pernah backup',
    };
  }

  const parsed = new Date(lastBackupAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return {
      shouldRemind: transactionCount > 0,
      daysSinceLastBackup: null,
      statusLabel: 'Belum pernah backup',
    };
  }

  const diffMs = Math.max(0, nowDate.getTime() - parsed.getTime());
  const days = Math.floor(diffMs / 86_400_000);
  const statusLabel =
    days === 0 ? 'Backup hari ini' : days === 1 ? 'Backup kemarin' : `${days} hari lalu`;

  return {
    shouldRemind: days >= reminderDays,
    daysSinceLastBackup: days,
    statusLabel,
  };
}
