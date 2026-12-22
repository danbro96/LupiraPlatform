# Changelog

## 0.1.0

- Oxlint presets `pure()`, `web()`, `mobile()` with the rules and options of `@danbro96/lupira-config-eslint` 0.6.0; each returns an Oxlint config for `oxlint.config.ts`.
- eslint-plugin-boundaries runs as an Oxlint JS plugin; hook and React Compiler rules are Oxlint's native `react/*`; typed rules run through `oxlint-tsgolint` (`options.typeAware`).
- `tsconfigRootDir` is gone: tsgolint finds each file's tsconfig.
