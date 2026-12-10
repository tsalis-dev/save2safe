const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const FULL_MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const FULL_DAYS_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

/**
 * Formats a Date into a local ISO-8601 timestamp WITHOUT trailing 'Z'
 * (e.g. "2026-12-01T01:30:00.000").
 * Guarantees SUBSTR(transaction_date, 1, 10) always equals the user's local calendar date
 * (preventing WIB/WITA/WIT 00:00–06:59 transactions from shifting to the previous UTC day).
 */
export function toLocalIsoTimestamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}.${ms}`;
}

/**
 * Safely parses either a date-only "YYYY-MM-DD" string (as local calendar date, never UTC-shifted)
 * or a full ISO datetime string.
 */
export function parseSafeDate(dateOrIso: string): Date {
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOrIso.trim());
  if (dateOnlyMatch) {
    return new Date(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3]),
      12,
      0,
      0,
      0
    );
  }
  return new Date(dateOrIso);
}

/**
 * Combines a chosen "YYYY-MM-DD" date with the local time-of-day from referenceIso (or now).
 */
export function buildLocalIsoForYmd(ymd: string, referenceIso?: string): string {
  const ref = referenceIso ? parseSafeDate(referenceIso) : new Date();
  const safeRef = Number.isNaN(ref.getTime()) ? new Date() : ref;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd.trim());
  if (!match) return toLocalIsoTimestamp(safeRef);
  const combined = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    safeRef.getHours(),
    safeRef.getMinutes(),
    safeRef.getSeconds(),
    safeRef.getMilliseconds()
  );
  return toLocalIsoTimestamp(combined);
}

export function toLocalDateKey(isoString: string): string {
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoString.trim());
  if (dateOnlyMatch) {
    return `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString.slice(0, 10);
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDateId(isoString: string): string {
  const date = parseSafeDate(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return `${date.getDate()} ${SHORT_MONTHS_ID[date.getMonth()]}`;
}

export function formatLongDateId(ymdOrIso: string): string {
  const date = parseSafeDate(ymdOrIso);
  if (Number.isNaN(date.getTime())) return ymdOrIso;
  return `${FULL_DAYS_ID[date.getDay()]}, ${date.getDate()} ${FULL_MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatFullDateTimeId(isoString: string): string {
  const date = parseSafeDate(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${SHORT_MONTHS_ID[date.getMonth()]} ${date.getFullYear()}, ${hh}:${mm}`;
}

export function formatTimeId(isoString: string): string {
  const date = parseSafeDate(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDateGroupHeaderId(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  const baseLabel = `${day} ${(SHORT_MONTHS_ID[monthIdx] ?? '').toUpperCase()} ${year}`;

  const now = new Date();
  const todayKey = toLocalDateKey(toLocalIsoTimestamp(now));
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(toLocalIsoTimestamp(yesterday));

  if (dateKey === todayKey) return `HARI INI • ${baseLabel}`;
  if (dateKey === yesterdayKey) return `KEMARIN • ${baseLabel}`;
  return baseLabel;
}

export function formatMonthYearShortId(date: Date): string {
  return `${SHORT_MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateChipLabel(isoString: string): string {
  const key = toLocalDateKey(isoString);
  const now = new Date();
  const todayKey = toLocalDateKey(toLocalIsoTimestamp(now));
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(toLocalIsoTimestamp(yesterday));
  const date = parseSafeDate(isoString);
  const short = formatShortDateId(isoString);
  const isDifferentYear = !Number.isNaN(date.getTime()) && date.getFullYear() !== now.getFullYear();

  if (key === todayKey) return `Hari ini, ${short}`;
  if (key === yesterdayKey) return `Kemarin, ${short}`;
  return isDifferentYear ? `${short} ${date.getFullYear()}` : short;
}
