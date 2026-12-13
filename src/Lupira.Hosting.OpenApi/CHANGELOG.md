# Changelog

## 0.3.0
- `DateTimeOffsetAsString` also restores `items: {type: string, format: date-time}` on `DateTimeOffset` collections (arrays, lists, `IEnumerable<T>`), with `null` added for `DateTimeOffset?` elements.

## 0.2.0
- Targets .NET 11 only: `Microsoft.AspNetCore.OpenApi` 11.0.0 and `Microsoft.OpenApi` 3.11.1. Documents are OpenAPI 3.2.0.
- `Scalar.AspNetCore` 3.4.3.
- `DropNullEnumMembers` has no effect: ASP.NET Core 11 no longer adds null to shared enum schemas.

## 0.1.0
- `OpenApiOptions.AddLupiraConventions(o => …)`: info block, security scheme (`ApiSecurity.Bearer/ApiKeyHeader/Cookie`), `AuthDetection`, `ProblemDetails` component with problem+json 401/500/bodyless 4xx–5xx responses, `DropNullEnumMembers`, `DateTimeOffsetAsString`, `IdempotencyHeader<TMarker>`, ordered `OperationTransformers`.
- `MapLupiraOpenApi(o => …)`: `/openapi/{documentName}.json`, Scalar at `/scalar` (title, theme), `/` → `/scalar` redirect, anonymous by default.
