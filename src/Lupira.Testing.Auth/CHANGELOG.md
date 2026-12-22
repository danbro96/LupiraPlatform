# Changelog

## 0.1.0
- `TestJwt.Mint(audience, azp, claims?, lifetime?)`: HMAC-signed token with `iss` = `TestJwt.Issuer`.
- `AddTestJwtValidation(schemes)`: named JwtBearer schemes validate against the test key without discovery.
