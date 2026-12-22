# Changelog

## 0.2.1

- Built with TypeScript 7.1; lints with Oxlint.

## 0.2.0

- `time`: `startOfWeek`, `monthMatrix`, `dayStartIso` and `dayEndIso` are removed; use `temporal`.

## 0.1.1

- `temporal`: calendar math on the global `Temporal` (`today`, `parseDay`, `dayOf`, `dayBounds`, `startOfWeek`, `monthMatrix`, `fmtDay`, `fmtInstant`, `instantOfDate`, `dateOfInstant`). The app installs the polyfill; the package imports nothing.
- `time`: `startOfWeek`, `monthMatrix`, `dayStartIso` and `dayEndIso` are `@deprecated` in favour of their `temporal` counterparts.

## 0.1.0

- `time`: local-date math and formatting (`ymd`, `parseYmd`, `addDays`, `monthMatrix`, `fmtTime`, `fmtDate`, `fmtWeekRange`, `dayStartIso`, …).
- `wording`: `plural`.
- `textSearch`: `searchTerms`, `matchesTerms`.
