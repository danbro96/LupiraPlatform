import type { InputFiltersOptions, MutationInvalidatesFn, MutationInvalidatesRule, MutatorObject, OperationOptions, Options, OverrideOutput, QueryOptions } from 'orval';

/** The `lupira-http` transport seam: the app installs the real transport, so generated code imports none of its own. */
export const transportMutator: MutatorObject = { path: '@danbro96/lupira-http/transport', name: 'apiRequest' };

export interface ClientOptions {
  /** The OpenAPI document, relative to the config. */
  input: string;
  filters?: InputFiltersOptions;
  /** The operations file or, for `tags-split`, its directory-and-name stem. */
  target: string;
  schemas: string;
  /** Defaults to {@link transportMutator}. */
  mutator?: MutatorObject;
  baseUrl?: string;
  /** Defaults to true; turn it off where several outputs share one schemas directory. */
  clean?: boolean;
  /** Merged over the react-query defaults; ignored by {@link fetchClient}. */
  query?: QueryOptions;
  operations?: Record<string, OperationOptions>;
}

function output(o: ClientOptions, client: 'react-query' | 'fetch', override: OverrideOutput): Options {
  return {
    input: { target: o.input, ...(o.filters && { filters: o.filters }) },
    output: {
      target: o.target,
      schemas: o.schemas,
      client,
      mode: 'tags-split',
      clean: o.clean ?? true,
      ...(o.baseUrl !== undefined && { baseUrl: o.baseUrl }),
      override: {
        mutator: o.mutator ?? transportMutator,
        fetch: { includeHttpResponseReturnType: false },
        ...(o.operations && { operations: o.operations }),
        ...override,
      },
    },
  };
}

/** React Query hooks over fetch: split query keys, exported key builders, and QUERY operations as queries. */
export function queryClient(o: ClientOptions): Options {
  return output(o, 'react-query', {
    query: { version: 5, signal: true, shouldExportKeys: true, shouldSplitQueryKey: true, isQuery: (_operation, verb) => verb === 'query', ...o.query },
  });
}

/** Plain functions that resolve to the response body, for callers that own their caching: sync engines, headless tasks. */
export function fetchClient(o: ClientOptions): Options {
  return output(o, 'fetch', {});
}

/** The two flavours of a BFF's `packages/api`: `query/*` for the web, `fetch/*` for the app's sync engine. They share one models directory. */
export function bffClients(spec: string, o: Pick<ClientOptions, 'filters' | 'query' | 'operations'> = {}): { query: Options; fetch: Options } {
  const shared = { input: spec, schemas: './src/generated/models', clean: false, ...(o.filters && { filters: o.filters }) };
  return {
    query: queryClient({ ...shared, target: './src/generated/query/client.ts', ...(o.query && { query: o.query }), ...(o.operations && { operations: o.operations }) }),
    fetch: fetchClient({ ...shared, target: './src/generated/fetch/client.ts' }),
  };
}

/** The leading static segments of a path, at most `depth`: `/api/items/{id}/participants` → `/api` at depth 1, `/api/items` at 2. */
export function resourceRoot(path: string, depth = 1): string {
  const segments: string[] = [];
  for (const segment of path.split('/').filter(Boolean)) {
    if (/[{}$:]/.test(segment) || segments.length === depth) break;
    segments.push(segment);
  }
  return `/${segments.join('/')}`;
}

/**
 * Each mutation refreshes the queries under its own {@link resourceRoot}: by default the whole service (`/contact-api`),
 * or one resource at depth 2 (`/contact-api/contacts`). `extra` rules cover effects that cross services. Needs
 * `shouldSplitQueryKey`, which {@link queryClient} sets. QUERY operations are skipped: their keys end in the request
 * body, which a prefix filter cannot match.
 */
export function resourceInvalidation(extra: MutationInvalidatesRule[] = [], depth = 1): MutationInvalidatesFn {
  return ({ mutations, queries }) => {
    const targets = new Map<string, string[]>();
    for (const q of queries) {
      if (q.verb === 'query') continue;
      const root = resourceRoot(q.path, depth);
      targets.set(root, [...(targets.get(root) ?? []), ...q.queryKeys]);
    }
    const onMutations = new Map<string, string[]>();
    for (const m of mutations) {
      const root = resourceRoot(m.path, depth);
      if (targets.has(root)) onMutations.set(root, [...(onMutations.get(root) ?? []), m.operationName]);
    }
    const rules = [...onMutations].map(([root, names]) => ({ onMutations: names, invalidates: targets.get(root)! }));
    return [...rules, ...extra];
  };
}
