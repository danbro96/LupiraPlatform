# @danbro96/lupira-config-oxlint

```ts
// oxlint.config.ts
import { mobile } from '@danbro96/lupira-config-oxlint';
export default mobile();
```

Install beside it: `oxlint` and `oxlint-tsgolint` (peers). Lint script: `oxlint`.

Presets: `pure` (tokens/domain packages), `web`, `mobile`. Only the preset's rules run (Oxlint's default `correctness` category is off). Boundaries come from eslint-plugin-boundaries v7, loaded as an Oxlint JS plugin; React apps also get the native `react/*` hook and React Compiler rules (eslint-plugin-react-hooks `recommended-latest`). Type-aware through `oxlint-tsgolint`: un-awaited promises (`no-floating-promises`, `void` included) and promise-returning callbacks where `void` is expected (`no-misused-promises`) are errors; `invalidateQueries` and the sync engine's `sync()` never reject and may float when written bare. `typescript/no-deprecated` warns on calls to `@deprecated` APIs, including generated client functions of retired endpoints. Linted files must belong to a tsconfig. `pure()` lints test files without the typed rules. Kit imports: `web()` takes icons only from `@danbro96/lupira-web-mui/icons` (app additions in `src/ui/icons.ts`); `mobile()` rejects Paper's `Appbar`, `Button`, `SegmentedButtons` and `Snackbar` for the `@danbro96/lupira-expo-paper` kit. `uiKit: false` drops both for an app outside the estate UI.

Options: `mobile({ ignores, generated, domainImportsGenerated, layers, uiKit })`, `web({ ignores, domain, uiKit })`, `pure({ element, allowModules, react })`. `layers` takes `{ name, pattern, imports, importedBy }` for folders outside the stack, e.g. a headless collector:

```ts
export default mobile({ layers: [{ name: 'collector', pattern: 'src/collector/**', imports: ['data', 'domain'], importedBy: ['state', 'ui'] }] });
```

Extra rules go in a trailing override:

```ts
const base = web();
export default { ...base, overrides: [...(base.overrides ?? []), { files: ['src/**/*.ts'], rules: { 'no-restricted-imports': ['error', { paths: ['lodash'] }] } }] };
```
