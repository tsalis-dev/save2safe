import {
  buildLocalIsoForYmd,
  formatLongDateId,
  formatShortDateId,
  parseSafeDate,
  toLocalDateKey,
  toLocalIsoTimestamp,
} from '@/utils/date-format';

describe('date-format local timestamp & specific date helpers', () => {
  it('formats local ISO timestamps without UTC shift', () => {
    const dt = new Date(2026, 11, 1, 1, 30, 15, 250); // 1 Dec 2026 01:30:15.250 local
    const iso = toLocalIsoTimestamp(dt);
    expect(iso).toBe('2026-12-01T01:30:15.250');
    expect(toLocalDateKey(iso)).toBe('2026-12-01');
  });

  it('combines a specific chosen YYYY-MM-DD with existing local clock time', () => {
    const combined = buildLocalIsoForYmd('2026-10-17', '2026-12-10T14:45:00.000');
    expect(combined).toBe('2026-10-17T14:45:00.000');
  });

  it('parses date-only strings safely as local calendar dates', () => {
    const d = parseSafeDate('2026-08-17');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(7);
    expect(d.getDate()).toBe(17);
    expect(formatShortDateId('2026-08-17')).toBe('17 Agu');
    expect(formatLongDateId('2026-08-17')).toContain('17 Agustus 2026');
  });
});
