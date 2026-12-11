// Calendar math on the global Temporal; the app installs the polyfill. Days travel as 'yyyy-MM-dd', instants as ISO strings.

const zoneOf = (zone?: string): string => zone ?? Temporal.Now.timeZoneId();

export function today(zone?: string, now: Temporal.Instant = Temporal.Now.instant()): Temporal.PlainDate {
  return dayOf(now, zone);
}

/** Null unless `s` is a real calendar day written 'yyyy-MM-dd'. */
export function parseDay(s: string): Temporal.PlainDate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  try {
    return Temporal.PlainDate.from(s, { overflow: 'reject' });
  } catch {
    return null;
  }
}

export function dayOf(instant: Temporal.Instant, zone?: string): Temporal.PlainDate {
  return instant.toZonedDateTimeISO(zoneOf(zone)).toPlainDate();
}

/** The half-open instants a local day spans; 23 or 25 hours on a DST change. */
export function dayBounds(day: Temporal.PlainDate, zone?: string): { start: Temporal.Instant; end: Temporal.Instant } {
  const z = zoneOf(zone);
  return { start: day.toZonedDateTime(z).toInstant(), end: day.add({ days: 1 }).toZonedDateTime(z).toInstant() };
}

/** Monday-first week start. */
export function startOfWeek(day: Temporal.PlainDate): Temporal.PlainDate {
  return day.subtract({ days: day.dayOfWeek - 1 });
}

/** The full Monday-first weeks covering the month (4–6 rows of 7 days). */
export function monthMatrix(month: Temporal.PlainYearMonth): Temporal.PlainDate[][] {
  const weeks: Temporal.PlainDate[][] = [];
  let cursor = startOfWeek(month.toPlainDate({ day: 1 }));
  do {
    const first = cursor;
    weeks.push(Array.from({ length: 7 }, (_, i) => first.add({ days: i })));
    cursor = cursor.add({ days: 7 });
  } while (cursor.month === month.month);
  return weeks;
}

export function fmtDay(day: Temporal.PlainDate, options?: Intl.DateTimeFormatOptions): string {
  return day.toLocaleString(undefined, options ?? { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtInstant(instant: Temporal.Instant, zone?: string, options?: Intl.DateTimeFormatOptions): string {
  return instant.toLocaleString(undefined, { timeZone: zoneOf(zone), ...(options ?? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) });
}

export function instantOfDate(date: Date): Temporal.Instant {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime());
}

export function dateOfInstant(instant: Temporal.Instant): Date {
  return new Date(instant.epochMilliseconds);
}
