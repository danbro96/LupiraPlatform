# Changelog

## 0.11.1

- Built with TypeScript 7.1; lints with Oxlint.

## 0.11.0
- `Button`: `icon` (a MaterialIcons glyph), `compact`, and the `destructiveText` variant (a danger-tinted text button).
- `PickerButton`: the value button behind date and time fields, muted until set, with an optional clear affordance.
- `ICONS`/`configureIcons`: `close` added.

## 0.10.0
- `SyncStatusView`: optional `opDetails(op)` picks what a parked change's Details shows (e.g. with secrets masked); the op itself by default.

## 0.9.0
- `EntryCodes`: a place's door codes over `EntryCode[]`, masked until tapped, hold copies; with `editable`, tapping a shown code edits it in a `Sheet` that also adds codes, and Remove asks through `useConfirm`. `onSave` gets an `EntryCodeDraft` whose `id` is null for a new code.
- `ICONS`/`configureIcons`: `entryCode` added.

## 0.8.1
- `SignOutButton` and `SyncStatusView`'s Discard show an error toast when the confirmed action throws.

## 0.8.0
- `SyncStatusView` disables Sync now while offline.
- `syncStatusLine` reports Offline ahead of a running sync.

## 0.7.0
- `IdentityHeader` is a compact row: a 40dp avatar beside the name and subtitle.
- `SignOutButton` is a settings row: "Sign out" with a logout icon, danger-tinted, still behind the confirm.
- `StatusBanner`: the connection/sync strip over a `StatusBannerState` (structurally `lupira-sync-engine`'s `BannerState`), with optional `onPress` and `progress`; colours from the theme's `BannerPalette`.
- `SyncStatusView`: the body of a sync screen over `SyncViewStatus` and `ParkedChange` (structurally `SyncStatus` and `ParkedOp`): status line with Sync now, progress, parked changes with Retry / Discard / Details, optional Retry all, queued count.
- `status`: `offlineBannerState(online)` for apps without sync, `syncStatusLine`, `changeCount`, and the structural types.
- `createPaperThemes` puts `lightBanner`/`darkBanner` on the theme under the app palette, so an app's own `banner*`/`onStatus` keys win.
- `ICONS`/`configureIcons`: `alert`, `chevronRight`, `cloudOff`, `signOut`, `sync` added.
- Depends on `@danbro96/lupira-tokens-core` ^0.3.0.

## 0.6.0
- `AccountButton` opens Settings directly: it takes only `name`, with no menu and no sign-out.
- `SignOutButton`: the confirmed sign-out row for a Settings screen's Account section.

## 0.5.0
- `IconButton` forwards Paper's own props (`style`, `disabled`, `selected`, `size`) and no longer forces `margin: 0`.
- `AccountButton` sets no margin of its own; its touch target comes from `hitSlop`.
- `ScreenToolbar` and `Sheet` take their spacing and corner radius from the tokens; `Sheet` is one `maxHeight` (80%) for both anchors and its title is Paper's `titleMedium`.

## 0.4.0
- Removed `VersionLine`; it lives in `lupira-expo-diagnostics`, which owns the build info it shows.

## 0.3.0
- `TextField` no longer sets `flex: 1`; it sizes itself. Put `style={{ flex: 1 }}` on a field that shares a row. `fieldGap` (theme/styles) spaces stacked fields.

## 0.2.0
- `useStackScreenOptions`: native-stack `screenOptions` that pad each screen above the system navigation bar (edge-to-edge).
- `Screen` (app background + optional status strip), `HeaderActions` (≤2 icons + overflow menu), `AccountButton` (avatar menu: Settings, Sign out), `IdentityHeader`, `VersionLine`, `SettingsNote`, `SettingsAction`, `Sheet`.
- Removed `SettingsButton`; use `AccountButton`. `ICONS`/`configureIcons`: `settings` dropped, `more` added.

## 0.1.2
- `navLight`/`navDark` are typed as `@react-navigation/native`'s `Theme`, so apps on React Navigation 7.3.15+ need no cast.

## 0.1.1
- Depends on `@danbro96/lupira-tokens-core` ^0.2.0.

## 0.1.0

- Components: `Button`, `ConfirmDialogHost`/`useConfirm`, `IconButton`, `ToastHost`/`useToastClearance`, `SettingsButton`, `Glyph`, `ScreenToolbar`, `TextField`, `SegmentedPicker`, `ActionMenu`, `ChoiceChips`.
- Theme: `useColors<P>()`, `createPaperThemes(light, dark)`, `paperSettings`, `cardSurface`.
- Hooks: `useLatestCallback`, `useBackDismiss`.
- `configureIcons()` for the glyphs the kit draws itself (`check`, `settings`).
