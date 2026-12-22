import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { OxlintConfig } from 'oxlint';
import { afterAll, describe, expect, it } from 'vitest';
import { mobile, pure, web, type ExtraLayer } from './index.ts';

const dirs: string[] = [];
const require = createRequire(import.meta.url);
const OXLINT = join(dirname(require.resolve('oxlint/package.json')), 'bin/oxlint');
const TSGOLINT = join(dirname(require.resolve('oxlint-tsgolint/package.json')), 'bin/tsgolint.js');

type Diagnostic = { code: string; filename: string; labels: { span: { offset: number } }[] };

/** Rule ids per linted file, in source order; `boundaries(dependencies)` reads as `boundaries/dependencies`. */
function lint(config: OxlintConfig, files: Record<string, string>): Record<string, string[]> {
  const cwd = mkdtempSync(join(tmpdir(), 'lupira-oxlint-'));
  dirs.push(cwd);
  writeFileSync(join(cwd, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx' }, include: ['src'] }));
  writeFileSync(join(cwd, '.oxlintrc.json'), JSON.stringify(config));
  for (const [path, source] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), source);
  }
  let out: string;
  try {
    out = execFileSync(process.execPath, [OXLINT, '-c', '.oxlintrc.json', '--format', 'json'], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, OXLINT_TSGOLINT_PATH: TSGOLINT },
    });
  } catch (error) {
    out = (error as { stdout: string }).stdout;
  }
  const { diagnostics } = JSON.parse(out) as { diagnostics: Diagnostic[] };
  const result: Record<string, string[]> = Object.fromEntries(Object.keys(files).filter((f) => /^src\/.*\.tsx?$/.test(f)).map((f) => [f, []]));
  const ordered = diagnostics.filter((d) => !d.code.startsWith('react(')).sort((a, b) => (a.labels[0]?.span.offset ?? 0) - (b.labels[0]?.span.offset ?? 0));
  for (const d of ordered) (result[d.filename] ??= []).push(d.code.replace(/^eslint\((.+)\)$/, '$1').replace(/^(\w+)\((.+)\)$/, '$1/$2'));
  return result;
}

afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const leaf = 'export const x = 1;\n';
const stack = {
  'src/domain/leaf.ts': leaf,
  'src/data/leaf.ts': leaf,
  'src/sync/leaf.ts': leaf,
  'src/state/leaf.ts': leaf,
  'src/ui/leaf.ts': leaf,
  'src/config/leaf.ts': leaf,
  'src/collector/leaf.ts': leaf,
  'src/data/api/generated/leaf.ts': leaf,
};

describe('mobile()', () => {
  const collector: ExtraLayer = { name: 'collector', pattern: 'src/collector/**', imports: ['data', 'domain'], importedBy: ['state', 'ui'] };

  it('allows downward imports, externals and the platform packages at their layers', () => {
    const result = lint(mobile({ layers: [collector] }), {
      ...stack,
      'src/data/a.ts': "import '../domain/leaf';\nimport '../config/leaf';\nimport react from 'react';\nimport '@danbro96/lupira-http/transport';\nimport '@danbro96/lupira-expo-oidc/tokenSession';\nimport '@danbro96/lupira-expo-sqlite/expoDb';\nimport '@danbro96/lupira-sync-core/lww';\nexport { react };\n",
      'src/domain/a.ts': "import '@danbro96/lupira-http/apiError';\nimport '@danbro96/lupira-domain-core/ids';\n",
      'src/ui/a.tsx': "import '../state/leaf';\nimport '../collector/leaf';\nimport '@danbro96/lupira-expo-paper/Button';\nimport '@danbro96/lupira-tokens-core/color';\n",
      'src/collector/a.ts': "import '../data/leaf';\nimport '../domain/leaf';\nimport '@danbro96/lupira-expo-oidc/oidc';\n",
      'src/data/a.test.ts': "import '@danbro96/lupira-expo-sqlite/node';\n",
      'src/sync/a.ts': "import '@danbro96/lupira-sync-engine/engine';\nimport '@danbro96/lupira-sync-engine/expo/triggers';\nimport '@danbro96/lupira-expo-query/invalidateOnChange';\n",
      'src/state/a.ts': "import '@danbro96/lupira-sync-engine/bannerState';\nimport '@danbro96/lupira-expo-query/mirrorQuery';\nimport '@danbro96/lupira-expo-oidc/authStore';\nimport '@danbro96/lupira-expo-diagnostics/sentryUser';\n",
      'src/ui/b.tsx': "import '@danbro96/lupira-sync-engine/expo/triggers';\nimport '@danbro96/lupira-expo-query/online';\nimport '@danbro96/lupira-expo-maplibre/mapAuthHeader';\nimport '@danbro96/lupira-expo-oidc/useOidcLogin';\n",
    });
    expect(Object.entries(result).filter(([, v]) => v.length)).toEqual([]);
  });

  it.each([
    ['domain imports data', 'src/domain/bad.ts', "import '../data/leaf';"],
    ['data imports sync', 'src/data/bad.ts', "import '../sync/leaf';"],
    ['sync imports state', 'src/sync/bad.ts', "import '../state/leaf';"],
    ['state imports ui', 'src/state/bad.ts', "import '../ui/leaf';"],
    ['collector imports ui', 'src/collector/bad.ts', "import '../ui/leaf';"],
    ['collector imports sync', 'src/collector/bad.ts', "import '../sync/leaf';"],
    ['config imports data', 'src/config/bad.ts', "import '../data/leaf';"],
    ['domain imports generated by default', 'src/domain/bad.ts', "import '../data/api/generated/leaf';"],
    ['data imports the paper kit', 'src/data/bad.ts', "import '@danbro96/lupira-expo-paper/Button';"],
    ['domain imports the oidc client', 'src/domain/bad.ts', "import '@danbro96/lupira-expo-oidc/oidc';"],
    ['an unknown platform package', 'src/ui/bad.tsx', "import '@danbro96/lupira-nonexistent';"],
    ['data imports the sync engine', 'src/data/bad.ts', "import '@danbro96/lupira-sync-engine/engine';"],
    ['domain imports the sync engine', 'src/domain/bad.ts', "import '@danbro96/lupira-sync-engine/types';"],
    ['data imports the query kit', 'src/data/bad.ts', "import '@danbro96/lupira-expo-query/mirrorQuery';"],
    ['domain imports the query kit', 'src/domain/bad.ts', "import '@danbro96/lupira-expo-query/queryClient';"],
    ['state imports the login hook', 'src/state/bad.ts', "import '@danbro96/lupira-expo-oidc/useOidcLogin';"],
    ['data imports the map auth header', 'src/data/bad.ts', "import '@danbro96/lupira-expo-maplibre/mapAuthHeader';"],
    ['production code imports the node test double', 'src/data/bad.ts', "import '@danbro96/lupira-expo-sqlite/node';"],
  ])('rejects: %s', (_name, path, source) => {
    const result = lint(mobile({ layers: [collector] }), { ...stack, [path]: `${source}\n` });
    expect(result[path]!.length).toBeGreaterThan(0);
  });

  it('rejects the Paper controls the kit replaces, in production code and tests', () => {
    const files = {
      'src/ui/a.tsx': "import { Button } from 'react-native-paper';\n",
      'src/ui/b.tsx': "import { Appbar, SegmentedButtons, Snackbar } from 'react-native-paper';\n",
      'src/ui/c.test.tsx': "import { Button as PaperButton } from 'react-native-paper';\n",
      'src/ui/d.tsx': "import { List, Text, TextInput } from 'react-native-paper';\n",
    };
    const result = lint(mobile(), files);
    expect(result['src/ui/a.tsx']).toEqual(['no-restricted-imports']);
    expect(result['src/ui/b.tsx']).toEqual(['no-restricted-imports', 'no-restricted-imports', 'no-restricted-imports']);
    expect(result['src/ui/c.test.tsx']).toEqual(['no-restricted-imports']);
    expect(result['src/ui/d.tsx']).toEqual([]);
  });

  it('drops the kit rule with uiKit: false, keeping the node test double out of production code', () => {
    const files = {
      'src/ui/a.tsx': "import { Button } from 'react-native-paper';\n",
      'src/data/a.ts': "import '@danbro96/lupira-expo-sqlite/node';\n",
    };
    const result = lint(mobile({ uiKit: false }), files);
    expect(result['src/ui/a.tsx']).toEqual([]);
    expect(result['src/data/a.ts']).toContain('no-restricted-imports');
  });

  it('lets domain import the generated types only on request', () => {
    const files = { ...stack, 'src/domain/a.ts': "import '../data/api/generated/leaf';\n" };
    expect(lint(mobile({ domainImportsGenerated: true }), files)['src/domain/a.ts']).toEqual([]);
  });

  it('rejects un-awaited and misused promises', () => {
    const path = 'src/data/bad.ts';
    const source = 'async function f(): Promise<void> {}\nf();\nvoid f();\nf().catch(() => {});\n[1].forEach(async () => {});\n';
    expect(lint(mobile(), { [path]: source })[path]).toEqual([
      'typescript/no-floating-promises',
      'typescript/no-floating-promises',
      'typescript/no-misused-promises',
    ]);
  });
});

describe('deprecation', () => {
  it('warns on a call to a @deprecated export, in app and pure presets', () => {
    const files = {
      'src/old.ts': '/** @deprecated Use fresh. */\nexport function stale(): number {\n  return 1;\n}\n',
      'src/use.ts': "import { stale } from './old';\nexport const n = stale();\n",
    };
    expect(lint(mobile(), files)['src/use.ts']).toEqual(['typescript/no-deprecated']);
    expect(lint(pure(), files)['src/use.ts']).toEqual(['typescript/no-deprecated']);
  });
});

describe('web()', () => {
  const files = {
    'src/domain/leaf.ts': leaf,
    'src/data/leaf.ts': leaf,
    'src/state/leaf.ts': leaf,
    'src/ui/leaf.ts': leaf,
    'src/config/leaf.ts': leaf,
  };

  it('allows downward imports and the platform packages at their layers', () => {
    const result = lint(web({ domain: true }), {
      ...files,
      'src/data/a.ts': "import '../domain/leaf';\nimport '@danbro96/lupira-http/transport';\nimport '@danbro96/lupira-web-session/cookieTransport';\n",
      'src/state/a.ts': "import '../data/leaf';\nimport '@danbro96/lupira-web-session/useSession';\n",
      'src/ui/a.tsx': "import '../state/leaf';\nimport '@danbro96/lupira-web-mui/theme';\nimport '@danbro96/lupira-tokens-core/color';\n",
    });
    expect(Object.entries(result).filter(([, v]) => v.length)).toEqual([]);
  });

  it.each([
    ['data imports state', 'src/data/bad.ts', "import '../state/leaf';"],
    ['state imports ui', 'src/state/bad.ts', "import '../ui/leaf';"],
    ['data imports the web kit', 'src/data/bad.ts', "import '@danbro96/lupira-web-mui/theme';"],
    ['data imports useSession', 'src/data/bad.ts', "import '@danbro96/lupira-web-session/useSession';"],
    ['an unknown platform package', 'src/ui/bad.tsx', "import '@danbro96/lupira-nonexistent';"],
  ])('rejects: %s', (_name, path, source) => {
    const result = lint(web({ domain: true }), { ...files, [path]: `${source}\n` });
    expect(result[path]!.length).toBeGreaterThan(0);
  });

  it('takes icons only from the web kit, with app additions in src/ui/icons.ts', () => {
    const icons = {
      'src/ui/a.tsx': "import CloseIcon from '@mui/icons-material/Close';\nexport { CloseIcon };\n",
      'src/ui/b.tsx': "import { Close } from '@mui/icons-material';\nexport { Close };\n",
      'src/ui/icons.ts': "export { default as TodayIcon } from '@mui/icons-material/TodayOutlined';\n",
      'src/ui/c.tsx': "import { CloseIcon } from '@danbro96/lupira-web-mui/icons';\nexport { CloseIcon };\n",
    };
    const result = lint(web(), icons);
    expect(result['src/ui/a.tsx']).toEqual(['no-restricted-imports']);
    expect(result['src/ui/b.tsx']).toEqual(['no-restricted-imports']);
    expect(result['src/ui/icons.ts']).toEqual([]);
    expect(result['src/ui/c.tsx']).toEqual([]);
    expect(lint(web({ uiKit: false }), icons)['src/ui/a.tsx']).toEqual([]);
  });
});
