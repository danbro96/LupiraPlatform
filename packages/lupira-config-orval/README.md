# @danbro96/lupira-config-orval

```ts
// packages/api/orval.config.ts — a BFF's two flavours over one set of models
import { defineConfig } from 'orval';
import { bffClients, resourceInvalidation } from '@danbro96/lupira-config-orval';

export default defineConfig(bffClients('../../openapi/LupiraCalBff.json', { query: { mutationInvalidates: resourceInvalidation() } }));
```

`bffClients(spec, { filters, query, operations })` → `query` (React Query hooks for the web) and `fetch` (plain functions for the sync engine), written to `./src/generated/{query,fetch}/client.ts` over one `./src/generated/models` that is never cleaned. `queryClient(options)` and `fetchClient(options)` build one project each (`input`, `target`, `schemas`, optional `filters`, `mutator`, `baseUrl`, `clean`, `query`, `operations`).

Both use `tags-split`, resolve to the response body, and call the `@danbro96/lupira-http` transport (`transportMutator`, an import specifier, so no shim file); pass `mutator` for an app-owned fetcher. `queryClient` also sets React Query v5 with split query keys (`['api', 'items', id]`, so a collection's key is a prefix of its children's), exported key builders, and `isQuery` for QUERY operations.

`resourceInvalidation(extra?, depth = 1)` generates the invalidation: a mutation refreshes every query under the same leading path segments. At depth 1 that is the service (`/contact-api/contacts/{id}/tags` → everything under `/contact-api`); depth 2 narrows it to one resource (`/contact-api/contacts`). Over-refreshing only refetches mounted queries; `extra` holds rules for effects that cross services. QUERY operations are not refreshed, because their keys end in the request body. Generated invalidation does not await the refetch, and a caller's `onSuccess` runs after it.

Peer: `orval` ^8.52.0.
