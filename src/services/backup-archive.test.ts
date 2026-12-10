import JSZip from 'jszip';
import {
  buildBackupZipBytes,
  evaluateBackupReminder,
  extractFileNameFromUri,
  isValidSqliteHeader,
  parseAndValidateBackupZip,
} from '@/services/backup-archive';

function makeFakeSqliteBytes(payload = 'hello-save2safe'): Uint8Array {
  const header = 'SQLite format 3\0';
  const combined = header + payload;
  const bytes = new Uint8Array(combined.length);
  for (let i = 0; i < combined.length; i += 1) {
    bytes[i] = combined.charCodeAt(i);
  }
  return bytes;
}

describe('backup-archive (TDD)', () => {
  it('detects valid vs corrupted SQLite 16-byte magic header', () => {
    expect(isValidSqliteHeader(makeFakeSqliteBytes())).toBe(true);
    expect(isValidSqliteHeader(new Uint8Array([1, 2, 3, 4]))).toBe(false);
    expect(isValidSqliteHeader(new TextEncoder().encode('NOT_A_SQLITE_FILE_1234'))).toBe(false);
  });

  it('builds and validates a full .zip backup containing manifest.json, save2safe.db, and receipts/', async () => {
    const dbBytes = makeFakeSqliteBytes('wallet-and-tx-data');
    const receiptA = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const receiptB = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);

    const zipBytes = await buildBackupZipBytes({
      dbBytes,
      receipts: [
        { fileName: 'rcp_20261210_a.jpg', bytes: receiptA },
        { fileName: 'rcp_20261210_b.jpg', bytes: receiptB },
      ],
      schemaVersion: 1,
      appVersion: '1.0.0',
      createdAt: '2026-12-10T05:30:00.000Z',
    });

    const parsed = await parseAndValidateBackupZip(zipBytes, 1);
    expect(parsed.manifest.app).toBe('save2safe');
    expect(parsed.manifest.schemaVersion).toBe(1);
    expect(parsed.manifest.receiptCount).toBe(2);
    expect(Array.from(parsed.dbBytes)).toEqual(Array.from(dbBytes));
    expect(parsed.receipts).toHaveLength(2);
    expect(parsed.receipts.map((r) => r.fileName).sort()).toEqual([
      'rcp_20261210_a.jpg',
      'rcp_20261210_b.jpg',
    ]);
  });

  it('rejects foreign zip files, newer schema versions, and corrupted SQLite bytes', async () => {
    // 1. Missing manifest
    const emptyZip = await new JSZip().generateAsync({ type: 'uint8array' });
    await expect(parseAndValidateBackupZip(emptyZip, 1)).rejects.toThrow(/manifest/i);

    // 2. Wrong app identifier
    const wrongAppZip = new JSZip();
    wrongAppZip.file('manifest.json', JSON.stringify({ app: 'other-app', schemaVersion: 1 }));
    wrongAppZip.file('save2safe.db', makeFakeSqliteBytes());
    await expect(
      parseAndValidateBackupZip(await wrongAppZip.generateAsync({ type: 'uint8array' }), 1)
    ).rejects.toThrow(/save2safe/i);

    // 3. Incompatible future schema version
    const futureZip = new JSZip();
    futureZip.file(
      'manifest.json',
      JSON.stringify({ app: 'save2safe', schemaVersion: 99, createdAt: '2027-01-01T00:00:00Z', receiptCount: 0 })
    );
    futureZip.file('save2safe.db', makeFakeSqliteBytes());
    await expect(
      parseAndValidateBackupZip(await futureZip.generateAsync({ type: 'uint8array' }), 1)
    ).rejects.toThrow(/versi/i);

    // 4. Corrupted non-SQLite database file
    const badDbZip = new JSZip();
    badDbZip.file(
      'manifest.json',
      JSON.stringify({ app: 'save2safe', schemaVersion: 1, createdAt: '2026-12-10T00:00:00Z', receiptCount: 0 })
    );
    badDbZip.file('save2safe.db', new TextEncoder().encode('CORRUPTED_DATA_NOT_SQLITE'));
    await expect(
      parseAndValidateBackupZip(await badDbZip.generateAsync({ type: 'uint8array' }), 1)
    ).rejects.toThrow(/rusak|valid/i);
  });

  it('extracts clean filenames from receipt URIs safely (preventing path traversal)', () => {
    expect(extractFileNameFromUri('file:///data/user/0/app/files/receipts/rcp_01.jpg')).toBe('rcp_01.jpg');
    expect(extractFileNameFromUri('receipts/../../evil.jpg')).toBe('evil.jpg');
    expect(extractFileNameFromUri('')).toBeNull();
  });

  it('evaluates periodic backup reminder accurately', () => {
    const now = new Date('2026-12-10T12:00:00.000Z');

    // Never backed up -> remind if reminderDays > 0 and has data
    const never = evaluateBackupReminder(null, 7, 5, now);
    expect(never.shouldRemind).toBe(true);
    expect(never.statusLabel).toBe('Belum pernah backup');

    // Fresh backup 2 days ago -> no reminder
    const fresh = evaluateBackupReminder('2026-12-08T10:00:00.000Z', 7, 10, now);
    expect(fresh.shouldRemind).toBe(false);
    expect(fresh.daysSinceLastBackup).toBe(2);

    // Overdue backup 9 days ago -> remind
    const overdue = evaluateBackupReminder('2026-12-01T10:00:00.000Z', 7, 10, now);
    expect(overdue.shouldRemind).toBe(true);
    expect(overdue.daysSinceLastBackup).toBe(9);

    // Disabled (0 days) -> never remind
    const disabled = evaluateBackupReminder('2026-10-01T10:00:00.000Z', 0, 10, now);
    expect(disabled.shouldRemind).toBe(false);
  });
});
