import { describe, expect, it } from 'vitest';
import { dateOfInstant, dayBounds, dayOf, fmtDay, fmtInstant, instantOfDate, monthMatrix, parseDay, startOfWeek, today } from './temporal.ts';

const STHLM = 'Europe/Stockholm';
const day = (s: string): Temporal.PlainDate => Temporal.PlainDate.from(s);

describe('parseDay', () => {
  it('reads a real calendar day', () => {
    expect(parseDay('2026-06-10')?.toString()).toBe('2026-06-10');
    expect(parseDay('2028-02-29')?.toString()).toBe('2028-02-29');
  });

  it('rejects anything else', () => {
    for (const s of ['2026-02-30', '2026-02-29', '2026-13-01', 'not-a-date', '', '2026-6-1', '2026-06-10T10:00']) expect(parseDay(s)).toBeNull();
  });
});

describe('today / dayOf', () => {
  it('reads the local day of an instant in the zone', () => {
    const at = Temporal.Instant.from('2026-06-10T22:30:00Z');
    expect(today('UTC', at).toString()).toBe('2026-06-10');
    expect(today(STHLM, at).toString()).toBe('2026-06-11');
    expect(dayOf(at, 'America/New_York').toString()).toBe('2026-06-10');
  });
});

describe('dayBounds', () => {
  it('spans 24 hours on an ordinary day', () => {
    const { start, end } = dayBounds(day('2026-06-10'), STHLM);
    expect(start.toString()).toBe('2026-06-09T22:00:00Z');
    expect(end.since(start).total('hours')).toBe(24);
  });

  it('spans 23 hours when the clocks go forward and 25 when they go back', () => {
    const spring = dayBounds(day('2026-03-29'), STHLM);
    const autumn = dayBounds(day('2026-10-25'), STHLM);
    expect(spring.end.since(spring.start).total('hours')).toBe(23);
    expect(autumn.end.since(autumn.start).total('hours')).toBe(25);
  });
});

describe('startOfWeek / monthMatrix', () => {
  it('starts weeks on Monday', () => {
    expect(startOfWeek(day('2026-06-10')).toString()).toBe('2026-06-08');
    expect(startOfWeek(day('2026-06-14')).toString()).toBe('2026-06-08');
    expect(startOfWeek(day('2026-06-08')).toString()).toBe('2026-06-08');
  });

  it('crosses month and year ends', () => {
    expect(startOfWeek(day('2026-01-01')).toString()).toBe('2025-12-29');
  });

  it('covers the month in whole Monday-first weeks', () => {
    const july = monthMatrix(Temporal.PlainYearMonth.from('2026-07'));
    expect(july).toHaveLength(5);
    expect(july[0]![0]!.toString()).toBe('2026-06-29');
    expect(july.at(-1)!.at(-1)!.toString()).toBe('2026-08-02');
    const june = monthMatrix(Temporal.PlainYearMonth.from('2026-06'));
    expect(june[0]![0]!.toString()).toBe('2026-06-01');
    expect(june.every((w) => w.length === 7)).toBe(true);
  });

  it('gives six rows when the month needs them', () => {
    expect(monthMatrix(Temporal.PlainYearMonth.from('2026-08'))).toHaveLength(6);
  });
});

describe('Date edge', () => {
  it('round-trips an instant', () => {
    const at = Temporal.Instant.from('2026-06-10T12:34:56.789Z');
    expect(instantOfDate(dateOfInstant(at)).equals(at)).toBe(true);
  });
});

describe('formatting', () => {
  it('formats a day and an instant in the zone', () => {
    expect(fmtDay(day('2026-06-10'), { day: 'numeric', month: 'long', year: 'numeric' })).toContain('2026');
    expect(fmtInstant(Temporal.Instant.from('2026-06-10T22:30:00Z'), STHLM, { hour: '2-digit', minute: '2-digit', hour12: false })).toContain('00:30');
  });
});
