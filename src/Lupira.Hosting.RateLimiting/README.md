# Lupira.Hosting.RateLimiting

Global token-bucket limiter, one bucket per caller per minute. The caller is the service client (`azp`), else the authenticated name (an API key's name), else the remote IP. Rejections are 429.

```csharp
builder.Services.AddLupiraRateLimiter(builder.Configuration, defaultRequestsPerMinute: 60);
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
```

Configuration: `RateLimit:RequestsPerMinute` overrides the default; `RateLimit:Clients:<client id or key name>` sets one caller's budget.
