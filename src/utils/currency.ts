export interface FormatRupiahOptions {
  signed?: boolean;
  compact?: boolean;
}

/**
 * Ensures every monetary amount stored or computed in save2safe is a finite integer Rupiah.
 */
export function assertIntegerRupiah(amount: number): number {
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) {
    throw new Error(`Nominal Rupiah harus bilangan bulat valid, diterima: ${amount}`);
  }
  return amount;
}

function formatGroupedInteger(absValue: number): string {
  return String(absValue).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatCompactIndonesian(absValue: number): string {
  if (absValue >= 1_000_000_000) {
    const val = (absValue / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${val} M`;
  }
  if (absValue >= 1_000_000) {
    const val = (absValue / 1_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${val} jt`;
  }
  if (absValue >= 1_000) {
    const val = (absValue / 1_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} rb`;
  }
  return String(absValue);
}

export function formatRupiah(amount: number, options: FormatRupiahOptions = {}): string {
  const safeAmount = assertIntegerRupiah(amount);
  const { signed = false, compact = false } = options;

  const sign =
    safeAmount < 0 ? '-' : signed && safeAmount > 0 ? '+' : '';
  const absValue = Math.abs(safeAmount);
  const formatted = compact
    ? formatCompactIndonesian(absValue)
    : formatGroupedInteger(absValue);

  return `${sign}Rp ${formatted}`;
}

export function parseRupiahInput(input: string): number {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) {
    return 0;
  }
  const parsed = Number.parseInt(digits, 10);
  return assertIntegerRupiah(parsed);
}
