using System.Net;
using System.Net.Http.Headers;
using Lupira.Auth.Service.AspNetCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Lupira.Auth.Service.UnitTests;

public sealed class ServiceJwtAllowedClientsTests
{
    private const string Issuer = "https://auth.example/";
    private const string Audience = "lupira-assistant";
    private static readonly SymmetricSecurityKey Key = new(new byte[32]);

    private static async Task<WebApplication> StartAsync()
    {
        var options = new ServiceAuthOptions
        {
            Authority = Issuer,
            Audience = Audience,
            AllowedClients = ["lupira-cal-dispatcher-svc", "lupira-comms-api-svc"],
        };
        var builder = WebApplication.CreateSlimBuilder(new WebApplicationOptions { EnvironmentName = Environments.Production });
        builder.WebHost.UseTestServer();
        builder.Services.AddAuthentication().AddLupiraServiceAuth(options);
        builder.Services.Configure<JwtBearerOptions>(ServiceAuthOptions.JwtSchemeName, o =>
        {
            o.Configuration = new OpenIdConnectConfiguration { Issuer = Issuer };
            o.Configuration.SigningKeys.Add(Key);
        });
        builder.Services.AddAuthorization(o => o.AddLupiraServicePolicy(options));
        var app = builder.Build();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapGet("/fires", (CurrentService service) => service.RequireCaller().Actor).RequireAuthorization(ServiceAuthHandler.SchemeName);
        await app.StartAsync();
        return app;
    }

    private static async Task<HttpResponseMessage> GetAsync(WebApplication app, string? azp)
    {
        var claims = new Dictionary<string, object> { ["sub"] = "ak-client" };
        if (azp is not null) claims["azp"] = azp;
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = Audience,
            Claims = claims,
            Expires = DateTime.UtcNow.AddMinutes(5),
            SigningCredentials = new SigningCredentials(Key, SecurityAlgorithms.HmacSha256),
        });
        var client = app.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await client.GetAsync("/fires");
    }

    [Fact]
    public async Task An_allowed_client_authenticates_as_that_service()
    {
        await using var app = await StartAsync();

        var res = await GetAsync(app, "lupira-cal-dispatcher-svc");

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("service:lupira-cal-dispatcher-svc", await res.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("lupira-assistant-mobile")]
    [InlineData(null)]
    public async Task A_token_for_the_audience_from_another_client_is_401(string? azp)
    {
        await using var app = await StartAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await GetAsync(app, azp)).StatusCode);
    }
}
