const MONTH_FULL_ID = [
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
];

const MONTH_SHORT_ID = [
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
];

export interface CycleRange {
  start: string;
  end: string;
  label: string;
}

function parseIsoDate(dateInput: Date | string): { year: number; month: number; day: number } {
  if (typeof dateInput === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput);
    if (!match) {
      throw new Error(`Format tanggal ISO tidak valid: "${dateInput}"`);
    }
    return {
      year: Number.parseInt(match[1], 10),
      month: Number.parseInt(match[2], 10), // 1..12
      day: Number.parseInt(match[3], 10),
    };
  }

  return {
    year: dateInput.getFullYear(),
    month: dateInput.getMonth() + 1,
    day: dateInput.getDate(),
  };
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function addMonths(year: number, month1Based: number, delta: number): { year: number; month: number } {
  const zeroBased = (year * 12 + (month1Based - 1)) + delta;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = (zeroBased % 12 + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

function clampDay(year: number, month1Based: number, desiredDay: number): number {
  const safeStart = Math.max(1, Math.min(31, Math.trunc(desiredDay)));
  return Math.min(safeStart, daysInMonth(year, month1Based));
}

function toIso(year: number, month1Based: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function subtractOneDay(year: number, month1Based: number, day: number): { year: number; month: number; day: number } {
  const dt = new Date(Date.UTC(year, month1Based - 1, day - 1));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

/**
 * Computes the active monthly billing/budget cycle [start, end] (inclusive YYYY-MM-DD)
 * given a reference date and user-configured payday start day (1..31).
 */
export function getCycleRange(referenceDate: Date | string, cycleStartDay: number): CycleRange {
  const ref = parseIsoDate(referenceDate);
  const safeStartDay = Math.max(1, Math.min(31, Math.trunc(cycleStartDay)));

  if (safeStartDay === 1) {
    const endDay = daysInMonth(ref.year, ref.month);
    return {
      start: toIso(ref.year, ref.month, 1),
      end: toIso(ref.year, ref.month, endDay),
      label: `${MONTH_FULL_ID[ref.month - 1]} ${ref.year}`,
    };
  }

  const currentMonthStartDay = clampDay(ref.year, ref.month, safeStartDay);
  const startMonthInfo =
    ref.day >= currentMonthStartDay
      ? { year: ref.year, month: ref.month }
      : addMonths(ref.year, ref.month, -1);

  const startDay = clampDay(startMonthInfo.year, startMonthInfo.month, safeStartDay);
  const nextCycleMonthInfo = addMonths(startMonthInfo.year, startMonthInfo.month, 1);
  const nextCycleStartDay = clampDay(nextCycleMonthInfo.year, nextCycleMonthInfo.month, safeStartDay);
  const endDate = subtractOneDay(nextCycleMonthInfo.year, nextCycleMonthInfo.month, nextCycleStartDay);

  const label = `${startDay} ${MONTH_SHORT_ID[startMonthInfo.month - 1]} – ${endDate.day} ${MONTH_SHORT_ID[endDate.month - 1]} ${endDate.year}`;

  return {
    start: toIso(startMonthInfo.year, startMonthInfo.month, startDay),
    end: toIso(endDate.year, endDate.month, endDate.day),
    label,
  };
}

export function shiftCycleReference(
  referenceDate: Date | string,
  cycleStartDay: number,
  deltaMonths: number
): string {
  const current = getCycleRange(referenceDate, cycleStartDay);
  const start = parseIsoDate(current.start);
  const shifted = addMonths(start.year, start.month, deltaMonths);
  const day = clampDay(shifted.year, shifted.month, cycleStartDay);
  return toIso(shifted.year, shifted.month, day);
}
