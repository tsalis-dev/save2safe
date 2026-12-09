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

export function toLocalDateKey(isoString: string): string {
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
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return `${date.getDate()} ${SHORT_MONTHS_ID[date.getMonth()]}`;
}

export function formatFullDateTimeId(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${SHORT_MONTHS_ID[date.getMonth()]} ${date.getFullYear()}, ${hh}:${mm}`;
}

export function formatTimeId(isoString: string): string {
  const date = new Date(isoString);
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
  const todayKey = toLocalDateKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday.toISOString());

  if (dateKey === todayKey) return `HARI INI • ${baseLabel}`;
  if (dateKey === yesterdayKey) return `KEMARIN • ${baseLabel}`;
  return baseLabel;
}

export function formatMonthYearShortId(date: Date): string {
  return `${SHORT_MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateChipLabel(isoString: string): string {
  const key = toLocalDateKey(isoString);
  const todayKey = toLocalDateKey(new Date().toISOString());
  const short = formatShortDateId(isoString);
  return key === todayKey ? `Hari ini, ${short}` : short;
}
