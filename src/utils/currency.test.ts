import {
  assertIntegerRupiah,
  formatRupiah,
  parseRupiahInput,
} from './currency';

describe('currency utilities', () => {
  describe('assertIntegerRupiah', () => {
    it('accepts valid integer Rupiah values including zero and negatives', () => {
      expect(assertIntegerRupiah(0)).toBe(0);
      expect(assertIntegerRupiah(150000)).toBe(150000);
      expect(assertIntegerRupiah(-25000)).toBe(-25000);
    });

    it('throws on floating point or non-finite values', () => {
      expect(() => assertIntegerRupiah(1500.5)).toThrow();
      expect(() => assertIntegerRupiah(Number.NaN)).toThrow();
      expect(() => assertIntegerRupiah(Number.POSITIVE_INFINITY)).toThrow();
    });
  });

  describe('formatRupiah', () => {
    it('formats positive integers with Indonesian dot thousand separators', () => {
      expect(formatRupiah(0)).toBe('Rp 0');
      expect(formatRupiah(500)).toBe('Rp 500');
      expect(formatRupiah(185000)).toBe('Rp 185.000');
      expect(formatRupiah(14850000)).toBe('Rp 14.850.000');
    });

    it('formats negative integers with leading minus before Rp', () => {
      expect(formatRupiah(-185000)).toBe('-Rp 185.000');
    });

    it('formats signed positive values with leading plus when signed=true', () => {
      expect(formatRupiah(8500000, { signed: true })).toBe('+Rp 8.500.000');
      expect(formatRupiah(-200000, { signed: true })).toBe('-Rp 200.000');
      expect(formatRupiah(0, { signed: true })).toBe('Rp 0');
    });

    it('formats compact Indonesian shorthand for dashboard badges', () => {
      expect(formatRupiah(8500000, { compact: true })).toBe('Rp 8,5 jt');
      expect(formatRupiah(4650000, { compact: true })).toBe('Rp 4,65 jt');
      expect(formatRupiah(420000, { compact: true })).toBe('Rp 420 rb');
      expect(formatRupiah(-420000, { compact: true, signed: true })).toBe('-Rp 420 rb');
      expect(formatRupiah(750, { compact: true })).toBe('Rp 750');
    });
  });

  describe('parseRupiahInput', () => {
    it('extracts integer Rupiah from formatted strings', () => {
      expect(parseRupiahInput('Rp 1.500.000')).toBe(1500000);
      expect(parseRupiahInput('250.000')).toBe(250000);
      expect(parseRupiahInput('')).toBe(0);
    });
  });
});
