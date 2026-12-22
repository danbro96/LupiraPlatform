# Changelog

## 0.1.0
- `AddLupiraRateLimiter(configuration, defaultRequestsPerMinute)`: global token bucket per caller (`azp`, then identity name, then remote IP), 429 on rejection, no queue.
- `RateLimit:RequestsPerMinute` default and `RateLimit:Clients:<id>` per-caller overrides.
