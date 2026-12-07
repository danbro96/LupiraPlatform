# Changelog

## 0.3.0
- Targets .NET 11 only.

## 0.2.0
- `CalendarKind.Holidays`: a computed, read-only holidays calendar.

## 0.1.0
- `FireRequest`, `FireAcceptedResponse`, `ItemPrompt`, `ItemAction`, `Ref`, `PromptFire` and the enums `RefKind`, `OutputKind`, `ActionKind`, `FallbackMode`, `ModelTier`, `PromptFireKind`, `PromptIntent`, `CalendarClass`, `CalendarKind`, unified from the Cal and Assistant copies.
- `RefKind.Place` and `OutputKind.Place` are part of the contract.
- Every enum serializes by name.
