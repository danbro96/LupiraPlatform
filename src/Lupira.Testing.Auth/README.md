# Lupira.Testing.Auth

Test-signed JWTs for in-process API tests. Set the app's `Authority` to `TestJwt.Issuer`, point its JwtBearer schemes at the test key, and mint tokens per caller.

```csharp
builder.UseSetting("Auth:Service:Authority", TestJwt.Issuer);
builder.ConfigureTestServices(s => s.AddTestJwtValidation(ServiceAuthOptions.JwtSchemeName));

client.DefaultRequestHeaders.Authorization = new("Bearer", TestJwt.Mint("lupira-gpt", azp: "lupira-comms-api-svc"));
```

`Mint` sets `iss`, `aud`, `azp`, `sub = ak-<azp>`, a 5-minute expiry, and any extra claims.
