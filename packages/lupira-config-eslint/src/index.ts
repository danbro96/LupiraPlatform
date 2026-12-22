import type { Linter } from 'eslint';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

type Policy = { from?: { element: { type: string } }; allow?: object[]; disallow?: object[] };

/** v7 entity-selector helper: `to('domain','data')` → [{ to: { element: { type: 'domain' } } }, …]. */
const to = (...types: string[]) => types.map((t) => ({ to: { element: { type: t } } }));

const platform = (source: string | string[], internalPath?: string | string[]) => ({
  to: { module: { origin: 'external', source, ...(internalPath && { internalPath }) } },
});

const fromEach = (types: string[], allow: object[]): Policy[] => types.map((t) => ({ from: { element: { type: t } }, allow }));

const EXTERNAL_MODULES: Policy = { allow: [{ to: { module: { origin: ['external', 'core'] } } }] } as unknown as Policy;
const NO_PLATFORM_BY_DEFAULT: Policy = { disallow: [platform('@danbro96/*')] } as unknown as Policy;
const EVERYWHERE: Policy = { allow: [platform(['@danbro96/lupira-tokens-*', '@danbro96/lupira-domain-*', '@danbro96/lupira-sync-core'])] } as unknown as Policy;

const CONFIG_FILES = ['*.config.js', '*.config.mjs', '*.config.ts', '*.config.mts'];

const RESOLVER = { typescript: { alwaysTryTypes: true } };

const parser = (jsx: boolean, tsconfigRootDir: string): Linter.Config['languageOptions'] => ({
  parser: tseslint.parser as Linter.Parser,
  parserOptions: { projectService: true, tsconfigRootDir, ...(jsx ? { ecmaFeatures: { jsx: true } } : {}) },
});

const plugins = (react: boolean): Linter.Config['plugins'] => ({
  boundaries: boundaries as unknown as NonNullable<Linter.Config['plugins']>[string],
  '@typescript-eslint': tseslint.plugin as unknown as NonNullable<Linter.Config['plugins']>[string],
  ...(react ? { 'react-hooks': reactHooks as unknown as NonNullable<Linter.Config['plugins']>[string] } : {}),
});

const hookRules = (react: boolean): Linter.RulesRecord => (react ? reactHooks.configs['recommended-latest'].rules : {});

const TYPED_RULES: Linter.RulesRecord = {
  '@typescript-eslint/no-floating-promises': [
    'error',
    {
      ignoreVoid: false,
      // Contracted never to reject: invalidation resolves without throwOnError; sync failures land in its status.
      allowForKnownSafeCalls: [
        { from: 'package', name: 'invalidateQueries', package: '@tanstack/query-core' },
        { from: 'package', name: 'sync', package: '@danbro96/lupira-sync-engine' },
      ],
    },
  ],
  '@typescript-eslint/no-misused-promises': 'error',
  '@typescript-eslint/no-deprecated': 'warn',
};

const WEB_ICON_IMPORTS = {
  group: ['@mui/icons-material', '@mui/icons-material/*'],
  message: 'Import icons from @danbro96/lupira-web-mui/icons; a glyph it lacks goes in src/ui/icons.ts.',
};

const SQLITE_NODE = { name: '@danbro96/lupira-expo-sqlite/node', message: 'node:sqlite is for tests; Metro cannot bundle it.' };

// TextInput stays importable: TextField's `left`/`right` adornments are Paper's TextInput.Icon / .Affix.
const PAPER_KIT = {
  name: 'react-native-paper',
  importNames: ['Appbar', 'Button', 'SegmentedButtons', 'Snackbar'],
  message: 'Use @danbro96/lupira-expo-paper (Button, SegmentedPicker, ToastHost); React Navigation owns the header.',
};

export interface TypedOptions {
  /** Absolute root for the type-aware rules' tsconfig lookup; pass `import.meta.dirname`. Defaults to the cwd. */
  tsconfigRootDir?: string;
}

export interface PureOptions extends TypedOptions {
  /** The element name lint messages report the package as. */
  element?: string;
  /** npm modules production code may import, e.g. the package's peer dependencies or a types-only package. */
  allowModules?: string[];
  /** JSX parsing plus the hook and React Compiler rules. */
  react?: boolean;
}

/**
 * Purity by construction: production modules may import nothing but each other and `allowModules`.
 * Test files get a trailing override block (v7 element patterns match folders, so a test-file glob
 * element could never classify them).
 */
export function pure({ element = 'package', allowModules = [], react = false, tsconfigRootDir = process.cwd() }: PureOptions = {}): Linter.Config[] {
  const policies: Policy[] = [{ from: { element: { type: element } }, allow: to(element) }];
  if (allowModules.length) {
    policies.push({
      from: { element: { type: element } },
      allow: [{ to: { module: { origin: ['external', 'core'], source: allowModules } } }],
    });
  }
  return [
    { ignores: ['node_modules/**', 'dist/**', ...CONFIG_FILES] },
    {
      files: ['src/**/*.{ts,tsx}'],
      languageOptions: parser(react, tsconfigRootDir),
      plugins: plugins(react),
      settings: {
        'boundaries/elements': [{ type: element, pattern: 'src/**' }],
        'import/resolver': RESOLVER,
      },
      rules: {
        // checkAllOrigins widens the rule from local elements to npm imports as well.
        'boundaries/dependencies': ['error', { checkAllOrigins: true, default: 'disallow', policies }],
        ...hookRules(react),
        ...TYPED_RULES,
      },
    },
    {
      // Tests may use the runner + node builtins for fixtures; the boundary gate is for production code.
      files: ['src/**/*.test.{ts,tsx}'],
      languageOptions: { parserOptions: { projectService: false } },
      rules: {
        'boundaries/dependencies': ['error', { default: 'disallow', policies }],
        ...tseslint.configs.disableTypeChecked.rules,
      },
    },
  ];
}

export interface AppOptions extends TypedOptions {
  /** Generated clients and other non-authored paths, on top of build output and config files. */
  ignores?: string[];
  /** Requires the estate UI kits (`lupira-web-mui` icons, `lupira-expo-paper` controls). Default true. */
  uiKit?: boolean;
}

export interface WebOptions extends AppOptions {
  /** Adds the pure `domain` layer below data. */
  domain?: boolean;
}

/**
 * The online-only web client: downward-only (domain →) data → state → ui, with `config` a leaf any layer may
 * import. Platform packages sit at the layer their name declares.
 */
export function web({ ignores = [], domain = false, uiKit = true, tsconfigRootDir = process.cwd() }: WebOptions = {}): Linter.Config[] {
  const below = domain ? ['domain'] : [];
  const policies: Policy[] = [
    ...(domain ? [{ from: { element: { type: 'domain' } }, allow: to('domain') }] : []),
    { from: { element: { type: 'data' } }, allow: to('data', ...below, 'config') },
    { from: { element: { type: 'state' } }, allow: to('state', 'data', ...below, 'config') },
    { from: { element: { type: 'ui' } }, allow: to('ui', 'state', 'data', ...below, 'config') },
    { from: { element: { type: 'config' } }, allow: [] },
    EXTERNAL_MODULES,
    NO_PLATFORM_BY_DEFAULT,
    EVERYWHERE,
    ...fromEach(['data', 'state', 'ui'], [platform('@danbro96/lupira-http')]),
    ...fromEach(['data', 'state', 'ui'], [platform('@danbro96/lupira-web-session', ['session', 'cookieTransport'])]),
    ...fromEach(['state', 'ui'], [platform('@danbro96/lupira-web-session', 'useSession')]),
    { from: { element: { type: 'ui' } }, allow: [platform('@danbro96/lupira-web-*')] },
  ];
  return [
    { ignores: ['node_modules/**', 'dist/**', ...ignores, ...CONFIG_FILES] },
    {
      files: ['src/**/*.{ts,tsx}'],
      languageOptions: parser(true, tsconfigRootDir),
      plugins: plugins(true),
      settings: {
        'boundaries/elements': [
          ...(domain ? [{ type: 'domain', pattern: 'src/domain/**' }] : []),
          { type: 'data', pattern: 'src/data/**' },
          { type: 'state', pattern: 'src/state/**' },
          { type: 'ui', pattern: 'src/ui/**' },
          { type: 'config', pattern: 'src/config/**' },
        ],
        'import/resolver': RESOLVER,
      },
      rules: {
        'boundaries/dependencies': ['error', { default: 'disallow', policies, checkAllOrigins: true }],
        ...hookRules(true),
        ...TYPED_RULES,
        ...(uiKit ? { 'no-restricted-imports': ['error', { patterns: [WEB_ICON_IMPORTS] }] } : {}),
      },
    },
    ...(uiKit ? [{ files: ['src/ui/icons.ts'], rules: { 'no-restricted-imports': 'off' } } satisfies Linter.Config] : []),
  ];
}

/** A folder of the mobile app outside the standard stack, e.g. a headless background-task layer. */
export interface ExtraLayer {
  name: string;
  pattern: string;
  /** Standard layers (and other extra layers) this one may import. */
  imports: string[];
  /** Standard layers that may import this one. */
  importedBy: string[];
}

export interface MobileOptions extends AppOptions {
  /** The orval output folder; its own element, importable from data upward. */
  generated?: string;
  /** Lets `domain` import the generated DTO types. */
  domainImportsGenerated?: boolean;
  layers?: ExtraLayer[];
}

const STACK = ['data', 'sync', 'state', 'ui'];

/**
 * The offline-first Expo app: downward-only domain → data → sync → state → ui, with `config` a leaf. Platform
 * packages sit at the layer their name declares; `expo-sqlite/node` is for tests only.
 */
export function mobile({ ignores = [], generated = 'src/data/api/generated', domainImportsGenerated = false, layers = [], uiKit = true, tsconfigRootDir = process.cwd() }: MobileOptions = {}): Linter.Config[] {
  const kitPaths = uiKit ? [PAPER_KIT] : [];
  const extra = layers.map((l) => l.name);
  const importedBy = (layer: string) => layers.filter((l) => l.importedBy.includes(layer)).map((l) => l.name);
  const stack = (layer: string, imports: string[]) =>
    ({ from: { element: { type: layer } }, allow: to(layer, ...imports, ...importedBy(layer), 'config') }) as Policy;
  const dataUp = [
    platform('@danbro96/lupira-http'),
    platform('@danbro96/lupira-expo-feedback'),
    platform('@danbro96/lupira-expo-diagnostics', ['log', 'sentryUser']),
    platform('@danbro96/lupira-expo-oidc', ['oidc', 'tokenSession']),
    platform('@danbro96/lupira-expo-sqlite', ['types', 'expoDb', 'migrate']),
  ];
  const policies = (...more: Policy[]): Policy[] => [
    { from: { element: { type: 'generated' } }, allow: to('generated', 'data') },
    { from: { element: { type: 'domain' } }, allow: to('domain', ...(domainImportsGenerated ? ['generated'] : [])) },
    stack('data', ['domain', 'generated']),
    stack('sync', ['data', 'domain', 'generated']),
    stack('state', ['sync', 'data', 'domain', 'generated']),
    stack('ui', ['state', 'sync', 'data', 'domain', 'generated']),
    ...layers.map((l) => ({ from: { element: { type: l.name } }, allow: to(l.name, ...l.imports, 'config') }) as Policy),
    { from: { element: { type: 'config' } }, allow: [] },
    EXTERNAL_MODULES,
    NO_PLATFORM_BY_DEFAULT,
    EVERYWHERE,
    { from: { element: { type: 'domain' } }, allow: [platform('@danbro96/lupira-http', 'apiError')] },
    ...fromEach([...STACK, ...extra], dataUp),
    ...fromEach(['sync', 'state', 'ui'], [platform(['@danbro96/lupira-sync-engine', '@danbro96/lupira-expo-query'])]),
    ...fromEach(['state', 'ui'], [platform('@danbro96/lupira-expo-oidc', 'authStore')]),
    { from: { element: { type: 'ui' } }, allow: [platform(['@danbro96/lupira-expo-paper', '@danbro96/lupira-expo-diagnostics', '@danbro96/lupira-expo-maplibre'])] },
    { from: { element: { type: 'ui' } }, allow: [platform('@danbro96/lupira-expo-oidc', 'useOidcLogin')] },
    ...more,
  ];
  const files = ['src/**/*.{ts,tsx}', 'App.tsx', 'index.ts'];
  return [
    { ignores: ['node_modules/**', '.expo/**', 'android/**', 'dist/**', `${generated}/**`, ...ignores, ...CONFIG_FILES] },
    {
      files,
      languageOptions: parser(true, tsconfigRootDir),
      plugins: plugins(true),
      settings: {
        'boundaries/elements': [
          { type: 'generated', pattern: `${generated}/**` },
          { type: 'domain', pattern: 'src/domain/**' },
          { type: 'data', pattern: 'src/data/**' },
          { type: 'sync', pattern: 'src/sync/**' },
          { type: 'state', pattern: 'src/state/**' },
          { type: 'ui', pattern: 'src/ui/**' },
          ...layers.map((l) => ({ type: l.name, pattern: l.pattern })),
          { type: 'config', pattern: 'src/config/**' },
        ],
        'import/resolver': RESOLVER,
      },
      rules: {
        'boundaries/dependencies': ['error', { default: 'disallow', policies: policies(), checkAllOrigins: true }],
        ...hookRules(true),
        ...TYPED_RULES,
        'no-restricted-imports': ['error', { paths: [SQLITE_NODE, ...kitPaths] }],
      },
    },
    {
      files: ['src/**/*.test.{ts,tsx}'],
      rules: {
        'boundaries/dependencies': ['error', {
          default: 'disallow',
          policies: policies({ allow: [platform('@danbro96/lupira-expo-sqlite', 'node')] } as unknown as Policy),
          checkAllOrigins: true,
        }],
        'no-restricted-imports': uiKit ? ['error', { paths: kitPaths }] : 'off',
      },
    },
  ];
}
