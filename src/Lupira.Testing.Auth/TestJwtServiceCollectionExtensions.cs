using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace Lupira.Testing.Auth;

public static class TestJwtServiceCollectionExtensions
{
    /// <summary>Validates the named JwtBearer schemes against <see cref="TestJwt"/> instead of the Authority's discovery document.</summary>
    public static IServiceCollection AddTestJwtValidation(this IServiceCollection services, params string[] schemes)
    {
        foreach (var scheme in schemes)
        {
            services.Configure<JwtBearerOptions>(scheme, o =>
            {
                o.Configuration = new OpenIdConnectConfiguration { Issuer = TestJwt.Issuer };
                o.Configuration.SigningKeys.Add(TestJwt.Key);
            });
        }

        return services;
    }
}
