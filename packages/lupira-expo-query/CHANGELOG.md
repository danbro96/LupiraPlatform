# Changelog

## 0.1.5

- Built with TypeScript 7.1; lints with Oxlint.

## 0.1.4

- `invalidateOnChange` passes the type-aware promise lint; no behaviour change.

## 0.1.3

- `@tanstack/query-async-storage-persister`, `@tanstack/react-query-persist-client` and `expo-sqlite` are no longer peers: GitHub Packages drops `peerDependenciesMeta`, so npm installed them anyway. An app using `queryClient` depends on them itself.

## 0.1.2

- `@tanstack/query-async-storage-persister`, `@tanstack/react-query-persist-client` and `expo-sqlite` are optional peers; only `queryClient` imports them.

## 0.1.1

- `queryClient`: queries whose data is not plain JSON (a `Map`, `Set`, `Date` or class instance anywhere in it) are no longer persisted; JSON would restore them as a different shape. `isPlainJson(value)` exported.

## 0.1.0

- `queryClient`: `createAppQueryClient({ persistRoots, buster, maxAgeMs? })` → `{ queryClient, persistOptions }`; successful queries under the allowlisted roots persist to `expo-sqlite/kv-store`, `gcTime` follows `maxAge` (7 days by default).
- `focus`: `connectFocusManager()` refetches stale queries when the app returns to the foreground.
- `online`: `connectOnlineManager()` (NetInfo internet reachability, then link state), `isOnline(state)`, `useOnline()`.
- `mirrorQuery(key, read)` and `onlineQuery(key, fetch)`: the two query option builders; `onlineQuery` retries once, never on a 4xx.
- `invalidateOnChange(queryClient, derivedRoots?)`: a sync engine `onChange` handler.
