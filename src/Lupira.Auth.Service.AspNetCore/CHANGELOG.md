# Changelog

## 0.2.0
- Targets .NET 11 only: `Microsoft.AspNetCore.Authentication.JwtBearer` 11.0.0.

## 0.1.0
- `ServiceAuthHandler`, `ServiceAuthOptions`, `CurrentService`, lifted from the Assistant and Comms copies.
- `AddLupiraServiceAuth(options)` (dev scheme, conditional `ServiceJwt` bearer, `CurrentService`), `AddLupiraServicePolicy(options)`, `ServiceAuthOptions.AuthenticationSchemes`.
