# Changelog

## 0.5.2

- Built with TypeScript 7.1; lints with Oxlint.

## 0.5.1

- `authStore`: `load()` persists the account it adopts from an install that predates `lastSub`, so a sign-out and relaunch no longer announce the same account as a change.

## 0.5.0

- `authStore`: `deriveFromTokens(tokens | null)` option returns `extend` state read from the session's tokens (`null` without a session); applied on `load()`, on sign-in, on every refresh and on sign-out.
- `authStore` persists the id token as `<prefix>.idToken` (cleared on sign-out); a refresh that issues none keeps the last one, a sign-in as another account never does.

## 0.4.3

- `clearSession` resolves when a SecureStore delete is refused (expo-secure-store 58 rejects it): the session is cleared in memory, sign-out listeners fire, and the failure is logged as `auth:persist-error`. A backend switch or refresh-driven sign-out no longer aborts on it.

## 0.4.2

- A refresh that returns after a sign-out or account switch is dropped instead of restoring the old session.
- `load()` hydrates once; repeat calls share the first, so a background task can't restore a rotated-out refresh token from storage.

## 0.4.1

- `load()` waits at most 3 s for a due token refresh; past that the app opens with the stored token and the refresh lands in the background.

## 0.4.0

- `oidc`: `getDiscovery` fetches `<issuer>/.well-known/openid-configuration` itself, bounded by `timeoutMs`; a failing status, empty body or non-JSON body rejects with the new `DiscoveryError` (status in the message). Trailing slashes on `issuer` are ignored. `OidcClient.clientId`.
- `useOidcLogin({ oidc, scopes, scheme, path, onTokens, log? })` → `{ status, error, retry, signIn, redirectUri }`: discovery, PKCE prompt and code exchange for a login screen. Pure state and sign-in steps in `oidcLogin`.
- `authStore`: `load()` refreshes a due stored token before `loaded` flips; `onSignOut(cb)` fires after every `clearSession` and is on the AuthPort; `startAutoRefresh()` refreshes on foregrounding and just before expiry, returns the stop.
- `tokenSession`: `REFRESH_MARGIN_MS`.
- Peers: `@danbro96/lupira-http` `^0.3.0`; new `react`, `react-native`. Ships precompiled by React Compiler.

## 0.3.0

- `authStore`: `createAuthStore({ keyPrefix, defaultApiUrl, defaultAuthMode, oidc, ... })` → a zustand store with `load`, `setBackend`, `setSession`, `clearSession`, `refreshIfNeeded`, `isAuthenticated`, `onSignIn`; registers itself as the lupira-http AuthPort.
- `authStore`: `onAccountChange(prevSub, nextSub)` is awaited before a sign-in as a different account than the last one (persisted as `<prefix>.lastSub`, kept across sign-out); `beforeSignOut(reason)`, `onDefinitiveFailure`, `onLoad`, typed `extend(set, get)` for app state and actions; `toAuthPort(getState)` for apps with a wider port.
- `oidc`: `hasAudience(token, audience)`.
- New peers: `@danbro96/lupira-http`, `zustand`.

## 0.2.0

- `createTokenRefresher`: optional `onDefinitiveFailure(e)`, called before `signOut()` when the token endpoint rejects the refresh token for good.

## 0.1.0

- `oidc`: `createOidcClient({ issuer, clientId, timeoutMs, log? })` → `getDiscovery`, `exchangeAuthCode`, `refreshTokens`; `RefreshError`, `TokenSet`, `decodeJwt`.
- `tokenSession`: `secureSessionStore(prefix)`, `createTokenRefresher(...)` (coalesced, rotation-safe refresh).
- `crypto`: side-effect polyfill for `crypto.getRandomValues` / `randomUUID` on Hermes.
