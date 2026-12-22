# Changelog

## 0.3.2

- Built with TypeScript 7.1; lints with Oxlint.

## 0.3.1

- Depends on `@danbro96/lupira-domain-core` ^0.2.0.

## 0.3.0

- **Breaking** `fuzzyDate`: `residencyStatus(movedIn, movedOut, today?)` takes `today` as a `Temporal.PlainDate` (default: today in the device's zone) and compares calendar days on Temporal.
- **Breaking** `residents`: the `today` parameter of `withResidency`, `residentsByPlace`, `parentsHomes`, `householdHomes` and `splitAddresses` is a `Temporal.PlainDate` with the same default.
- Depends on `@danbro96/lupira-domain-core` ^0.1.1; the app installs the Temporal polyfill.

## 0.2.0

- `residents`: `householdHomes(contactId, relations, residencies, today?)` and `HouseholdHome` — current Home places of a contact's close family and housemates, with each person's relation.

## 0.1.0

- `contactNames`: `initialsOf`, `attendeeName`, `deceasedLine`, `contactNameError`, `UNKNOWN_CONTACT`, `DISPLAY_NAME_FORMAT_LABELS`.
- `residents`: `residentsByPlace`, `residentsLine`, `otherResidentsLine`, `addressTypeLabel`, `addressMeta`, `parentsHomes`, `splitAddresses`, `withResidency`, `residencyPhrase`.
- `fuzzyDate`: `FuzzyDate`, `fmtFuzzyDate`, `fmtResidencyPeriod`, `parseFuzzyInput`, `fuzzyToInput`, `fuzzyKey`, `residencyStatus`.
