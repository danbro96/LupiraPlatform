# Changelog

## 0.4.2

- Built with TypeScript 7.1; lints with Oxlint.

## 0.4.1
- Peer `@danbro96/lupira-expo-paper` accepts 0.11.

## 0.4.0
- `log`: `reportOnce(error, area)` logs a failure and reports it to Sentry once per session per area + error, tagged `area: <area>`; `detach` goes through it.
- `sentryUser`: `setSentryUser(sub)` sets a pseudonymous Sentry user (SHA-256 of `sub`); null clears it.
- Peer `expo-crypto` >=57.0.3.
- Accepts `@danbro96/lupira-expo-paper` ^0.10.0.

## 0.3.2
- Accepts `@danbro96/lupira-expo-paper` ^0.9.0.

## 0.3.1
- `detach` reports each stage + error to Sentry once per session; repeats still reach the debug log.

## 0.3.0
- `log`: `detach(work, stage)` logs and reports a fire-and-forget promise's rejection to Sentry, tagged `area: <stage>`.
- `logDebug` writes to the console only in `__DEV__`; Sentry's console integration doubled every breadcrumb.
- `DebugLogScreen` Share and `useAutoUpdate` reload/check failures go through `detach` (`debug-log`, `updates`).

## 0.2.4
- Accepts `@danbro96/lupira-expo-paper` ^0.8.0.

## 0.2.3
- Accepts `@danbro96/lupira-expo-paper` ^0.7.0 and `@danbro96/lupira-tokens-core` ^0.3.0.

## 0.2.2
- Accepts `@danbro96/lupira-expo-paper` ^0.6.0.
- Peer `expo-constants` relaxed to >=57.0.19, so apps on that patch keep their native fingerprint.

## 0.2.1
- Accepts `@danbro96/lupira-expo-paper` ^0.5.0.

## 0.2.0
- `buildInfo`: `APP_NAME` and `APP_VERSION` from the Expo config, beside `UPDATE_LABEL`.
- `VersionLine`: the About line (name, marketing version, OTA label) every Settings screen ends with; moved here from `lupira-expo-paper`.
- `initSentry(dsn, options?)`: the shared Sentry setup (off without a DSN, no default PII, environment, OTA tags).
- Peer `lupira-expo-paper` ^0.3.0 || ^0.4.0; new peer `expo-constants`.

## 0.1.3
- Accepts `@danbro96/lupira-expo-paper` ^0.3.0.

## 0.1.2
- Accepts `@danbro96/lupira-expo-paper` ^0.2.0.

## 0.1.1
- Depends on `@danbro96/lupira-tokens-core` ^0.2.0.

## 0.1.0

- `log`: redacting `logDebug` buffer with Sentry breadcrumbs, `useDebugLog`, `clearDebugLog`, `redact`.
- `DebugLogScreen`: on-device view and share of the buffer.
- `DeveloperScreen`: backend presets, custom backend, diagnostics links and sync state, all passed as props.
- `buildInfo`: `UPDATE_ID`, `UPDATE_CHANNEL`, `UPDATE_LABEL`; `useAutoUpdate`: OTA check on foreground, reload when pending.
