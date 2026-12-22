# Changelog

## 0.1.1

- Built with TypeScript 7.1; lints with Oxlint.

## 0.1.0

- `mapAuthHeader`: `installMapAuthHeader({ subscribeToken, getToken, apiUrl })` keeps a bearer `TransformRequestManager` header scoped to the API origin in step with the token; returns an uninstall.
