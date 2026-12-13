import { describe, expect, it } from 'vitest';
import { addDays, daysFrom, fmtBlockTime, fmtDate, fmtTime, fmtWeekRange, parseYmd, sameDay, weekdayNames, ymd } from './time.ts';

describe('ymd round-trip', () => {
  it('formats and parses local dates', () => {
    const d = new Date(2026, 6, 7);
    expect(ymd(d)).toBe('2026-07-07');
    expect(sameDay(parseYmd('2026-07-07'), d)).toBe(true);
  });
});

describe('addDays', () => {
  it('crosses month boundaries', () => {
    expect(ymd(addDays(new Date(2026, 6, 31), 1))).toBe('2026-08-01');
    expect(ymd(addDays(new Date(2026, 0, 1), -1))).toBe('2025-12-31');
  });
});

describe('daysFrom', () => {
  it('yields consecutive days from the anchor, crossing months', () => {
    const days = daysFrom(new Date(2026, 6, 30), 3);
    expect(days.map(ymd)).toEqual(['2026-07-30', '2026-07-31', '2026-08-01']);
  });
});

describe('fmtBlockTime', () => {
  const start = new Date(2026, 7, 12, 15, 0);
  const end = new Date(2026, 7, 13, 11, 0);

  it('labels a block by its start on the day it starts', () => {
    expect(fmtBlockTime(start, end, new Date(2026, 7, 12))).toBe(fmtTime(start));
  });

  it('labels the carried-over part by when it ends', () => {
    expect(fmtBlockTime(start, end, new Date(2026, 7, 13))).toBe(`until ${fmtTime(end)}`);
  });
});

describe('fmtWeekRange', () => {
  const dm = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const start = new Date(2026, 8, 28);
  const end = new Date(2026, 9, 4);

  it('leaves the current year out', () => {
    expect(fmtWeekRange(start, end, new Date(2026, 5, 1))).toBe(`${dm(start)} – ${dm(end)}`);
  });

  it('names another year once, and both years across a year boundary', () => {
    expect(fmtWeekRange(start, end, new Date(2027, 0, 1))).toBe(`${dm(start)} – ${dm(end)} 2026`);
    const newYear = [new Date(2026, 11, 28), new Date(2027, 0, 3)] as const;
    expect(fmtWeekRange(...newYear, new Date(2026, 11, 30))).toBe(`${fmtDate(newYear[0])} – ${fmtDate(newYear[1])}`);
  });
});

describe('weekdayNames', () => {
  it('starts the week on Monday', () => {
    const names = weekdayNames();
    expect(names).toHaveLength(7);
    expect(names[0]).toBe(new Date(2026, 8, 28).toLocaleDateString(undefined, { weekday: 'short' }));
  });
});
