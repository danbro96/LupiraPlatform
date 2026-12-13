# @danbro96/lupira-http

Fetch-only HTTP plumbing shared by the Lupira web and mobile clients. No dependencies.
Generated clients call `apiRequest` from `@danbro96/lupira-http/transport`; each app installs its transport once with `setApiTransport`.
Mobile: `setApiTransport(createBearerMutator({ auth: authPort, timeoutMs: 10_000 }))`, with the auth store calling `setAuthPort` at module load.
`createBearerMutator` takes the bearer from `AuthPort.refresh(false)` (refreshed when near expiry), resolves to the parsed body (a JSON body that doesn't arrive complete is a transport failure) and throws `ApiError` (`status`, `type`, `title`, `traceId`) otherwise. Transient failures are retried for GET/HEAD only; writes are left to the caller's outbox. A 401 forces one token refresh and replays the request for any method.
Streams: `readSse(response.body, signal)` from `@danbro96/lupira-http/sse` yields spec-parsed frames; it works with browser `fetch` and `expo/fetch`.
