import { getCycleRange, shiftCycleReference } from './cycle-date';

describe('cycle-date utilities', () => {
  it('computes standard calendar month when cycleStartDay is 1', () => {
    expect(getCycleRange('2026-12-10', 1)).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
      label: 'Desember 2026',
    });

    expect(getCycleRange('2026-02-14', 1)).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
      label: 'Februari 2026',
    });
  });

  it('computes payday cycle when reference date is before cycleStartDay', () => {
    expect(getCycleRange('2026-12-10', 25)).toEqual({
      start: '2026-11-25',
      end: '2026-12-24',
      label: '25 Nov – 24 Des 2026',
    });
  });

  it('computes payday cycle across year boundary when reference date is on or after cycleStartDay', () => {
    expect(getCycleRange('2026-12-25', 25)).toEqual({
      start: '2026-12-25',
      end: '2027-01-24',
      label: '25 Des – 24 Jan 2027',
    });
  });

  it('clamps cycleStartDay safely for shorter months like February', () => {
    expect(getCycleRange('2026-02-28', 31)).toEqual({
      start: '2026-02-28',
      end: '2026-03-30',
      label: '28 Feb – 30 Mar 2026',
    });
  });

  it('shifts cycle reference forward and backward by months', () => {
    expect(shiftCycleReference('2026-12-10', 1, -1)).toBe('2026-11-01');
    expect(shiftCycleReference('2026-12-10', 1, 1)).toBe('2027-01-01');
    expect(shiftCycleReference('2026-12-10', 25, -1)).toBe('2026-10-25');
  });
});
