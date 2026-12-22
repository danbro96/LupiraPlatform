using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Lupira.Testing.Auth;

/// <summary>HMAC-signed tokens that a scheme wired with <see cref="TestJwtServiceCollectionExtensions.AddTestJwtValidation"/> accepts.</summary>
public static class TestJwt
{
    public const string Issuer = "https://auth.test/";

    internal static readonly SymmetricSecurityKey Key = new(Enumerable.Repeat((byte)7, 32).ToArray());

    public static string Mint(string audience, string azp, IReadOnlyDictionary<string, object>? claims = null, TimeSpan? lifetime = null)
    {
        var all = new Dictionary<string, object> { ["sub"] = $"ak-{azp}", ["azp"] = azp };
        foreach (var (name, value) in claims ?? new Dictionary<string, object>()) all[name] = value;
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = audience,
            Claims = all,
            Expires = DateTime.UtcNow.Add(lifetime ?? TimeSpan.FromMinutes(5)),
            SigningCredentials = new SigningCredentials(Key, SecurityAlgorithms.HmacSha256),
        });
    }
}
