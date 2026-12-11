import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { generate } from 'orval';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bffClients, fetchClient, queryClient, resourceInvalidation, resourceRoot } from './index.ts';

const json = (schema: object) => ({ '200': { description: 'ok', content: { 'application/json': { schema } } } });
const item = { $ref: '#/components/schemas/Item' };
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const listParam = { name: 'listId', in: 'path', required: true, schema: { type: 'string' } };
const noContent = { '204': { description: 'ok' } };

const spec = {
  openapi: '3.2.0',
  info: { title: 't', version: '1' },
  paths: {
    '/api/items': {
      get: { operationId: 'listItems', tags: ['Items'], responses: json({ type: 'array', items: item }) },
      post: { operationId: 'createItem', tags: ['Items'], requestBody: { content: { 'application/json': { schema: item } } }, responses: json(item) },
      query: {
        operationId: 'searchItems',
        tags: ['Items'],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { q: { type: 'string' } } } } } },
        responses: json({ type: 'array', items: item }),
      },
    },
    '/api/items/{id}': { parameters: [idParam], get: { operationId: 'getItem', tags: ['Items'], responses: json(item) } },
    '/api/items/{id}/archive': { parameters: [idParam], post: { operationId: 'archiveItem', tags: ['Archive'], responses: noContent } },
    '/api/lists/{listId}/entries': {
      parameters: [listParam],
      get: { operationId: 'listEntries', tags: ['Lists'], responses: json({ type: 'array', items: item }) },
      post: { operationId: 'addEntry', tags: ['Lists'], responses: noContent },
    },
    '/api/other': { post: { operationId: 'doOther', tags: ['Other'], responses: noContent } },
  },
  components: { schemas: { Item: { type: 'object', properties: { id: { type: 'string' } } } } },
};

describe('resourceRoot', () => {
  it.each([
    ['/api/items', '/api'],
    ['/api/items/{id}/participants', '/api'],
    ['/contact-api/contacts/${id}', '/contact-api'],
    ['/me', '/me'],
  ])('%s → %s at the default depth', (path, root) => {
    expect(resourceRoot(path)).toBe(root);
  });

  it.each([
    ['/api/items', '/api/items'],
    ['/api/items/{id}/participants', '/api/items'],
    ['/api/items/${id}', '/api/items'],
    ['/geo-api/places/prune', '/geo-api/places'],
    ['/api/lists/archived/all', '/api/lists'],
    ['/api/me', '/api/me'],
  ])('%s → %s at depth 2', (path, root) => {
    expect(resourceRoot(path, 2)).toBe(root);
  });

  it('stops at the first path parameter', () => {
    expect(resourceRoot('/api/lists/{id}/archived', 3)).toBe('/api/lists');
  });
});

describe('resourceInvalidation', () => {
  const op = (operationName: string, path: string, verb = 'get') => ({ operationId: operationName, operationName, verb, path, pathParams: [], tags: [] });
  const context = {
    mutations: [op('createItem', '/api/items', 'post'), op('archiveItem', '/api/items/{id}/archive', 'post'), op('addPage', '/pages/{id}', 'post'), op('doOther', '/other/x', 'post')],
    queries: [
      { ...op('listItems', '/api/items'), queryKeys: ['listItems'] },
      { ...op('getItem', '/api/items/{id}'), queryKeys: ['getItem'] },
      { ...op('searchItems', '/api/items', 'query'), queryKeys: ['searchItems'] },
      { ...op('listPage', '/pages'), queryKeys: ['listPage', 'listPageInfinite'] },
      { ...op('getTag', '/api/tags/{id}'), queryKeys: ['getTag'] },
    ],
  };

  it('refreshes the service of the mutation, keeping infinite keys and dropping QUERY operations', () => {
    expect(resourceInvalidation([{ onMutations: ['x'], invalidates: ['y'] }])(context as never)).toEqual([
      { onMutations: ['createItem', 'archiveItem'], invalidates: ['listItems', 'getItem', 'getTag'] },
      { onMutations: ['addPage'], invalidates: ['listPage', 'listPageInfinite'] },
      { onMutations: ['x'], invalidates: ['y'] },
    ]);
  });

  it('narrows to one resource at depth 2', () => {
    expect(resourceInvalidation([], 2)(context as never)).toEqual([
      { onMutations: ['createItem', 'archiveItem'], invalidates: ['listItems', 'getItem'] },
      { onMutations: ['addPage'], invalidates: ['listPage', 'listPageInfinite'] },
    ]);
  });
});

describe('generated clients', () => {
  let cwd: string;
  const read = (path: string) => readFileSync(join(cwd, 'src/generated', path), 'utf8');

  beforeAll(async () => {
    cwd = mkdtempSync(join(import.meta.dirname, '..', '.gen-'));
    writeFileSync(join(cwd, 'spec.json'), JSON.stringify(spec));
    const clients = bffClients('./spec.json', { query: { mutationInvalidates: resourceInvalidation() } });
    await generate(clients.query, cwd, { throwOnError: true });
    await generate(clients.fetch, cwd, { throwOnError: true });
  }, 60_000);

  afterAll(() => rmSync(cwd, { recursive: true, force: true }));

  it('imports the transport seam', () => {
    expect(read('query/items/items.ts')).toContain("from '@danbro96/lupira-http/transport'");
    expect(read('fetch/items/items.ts')).toContain("from '@danbro96/lupira-http/transport'");
  });

  it('splits query keys into path segments', () => {
    const items = read('query/items/items.ts');
    expect(items).toMatch(/getListItemsQueryKey = \(\) => \{\s*return \[\s*'api','items'\s*\]/);
    expect(items).toMatch(/getGetItemQueryKey = \(id: string,\) => \{\s*return \[\s*'api','items',id\s*\]/);
  });

  it('makes a QUERY operation a query hook that sends the QUERY method', () => {
    const items = read('query/items/items.ts');
    expect(items).toContain('export function useSearchItems');
    expect(items).toContain("method: 'QUERY'");
  });

  it('invalidates the mutation’s resource on success', () => {
    const items = read('query/items/items.ts');
    expect(items).toContain("[getListItemsQueryKey(), ['api','items'], ['api','lists']].some");
    expect(items).not.toContain('getSearchItemsQueryKey(), [');
    expect(read('query/archive/archive.ts')).toContain("['api','items']");
    expect(read('query/lists/lists.ts')).toContain("['api','items']");
    expect(read('query/other/other.ts')).toContain("[getListItemsQueryKey(), ['api','items'], ['api','lists']].some");
  });

  it('generates plain functions without hooks in the fetch flavour, over one shared models directory', () => {
    const items = read('fetch/items/items.ts');
    expect(items).not.toContain('@tanstack/react-query');
    expect(items).toContain('export const createItem');
    expect(existsSync(join(cwd, 'src/generated/models/item.ts'))).toBe(true);
    expect(existsSync(join(cwd, 'src/generated/query/models'))).toBe(false);
  });
});

describe('presets', () => {
  it('queryClient and fetchClient carry the shared defaults and let the caller override', () => {
    const base = { input: './s.json', target: './out/client.ts', schemas: './out/models' };
    const q = queryClient({ ...base, query: { signal: false }, baseUrl: '' });
    expect(q.output).toMatchObject({ client: 'react-query', mode: 'tags-split', clean: true, baseUrl: '', override: { mutator: { name: 'apiRequest' }, query: { signal: false, shouldSplitQueryKey: true, version: 5 } } });
    const f = fetchClient({ ...base, clean: false, mutator: { path: './m.ts', name: 'apiFetch' } });
    expect(f.output).toMatchObject({ client: 'fetch', clean: false, override: { mutator: { path: './m.ts', name: 'apiFetch' }, fetch: { includeHttpResponseReturnType: false } } });
  });

  it('bffClients shares one models directory and never cleans it', () => {
    const { query, fetch } = bffClients('./spec.json');
    expect(query.output).toMatchObject({ schemas: './src/generated/models', clean: false, target: './src/generated/query/client.ts' });
    expect(fetch.output).toMatchObject({ schemas: './src/generated/models', clean: false, target: './src/generated/fetch/client.ts' });
  });
});
