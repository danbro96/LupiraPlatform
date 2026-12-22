using System.Net;
using System.Net.Http.Headers;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Lupira.Testing.Auth.UnitTests;

public sealed class TestJwtTests
{
    private const string Audience = "lupira-gpt";

    private static async Task<WebApplication> StartAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddAuthentication().AddJwtBearer("Svc", o =>
        {
            o.Authority = TestJwt.Issuer;
            o.Audience = Audience;
            o.MapInboundClaims = false;
        });
        builder.Services.AddTestJwtValidation("Svc");
        builder.Services.AddAuthorization(o => o.AddPolicy("svc", p => p.AddAuthenticationSchemes("Svc").RequireAuthenticatedUser()));
        var app = builder.Build();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapGet("/", (HttpContext c) => c.User.FindFirst("azp")!.Value).RequireAuthorization("svc");
        await app.StartAsync();
        return app;
    }

    private static Task<HttpResponseMessage> GetAsync(WebApplication app, string token)
    {
        var client = app.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client.GetAsync("/");
    }

    [Fact]
    public async Task A_minted_token_validates_and_carries_its_azp()
    {
        await using var app = await StartAsync();

        var res = await GetAsync(app, TestJwt.Mint(Audience, "lupira-comms-api-svc"));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("lupira-comms-api-svc", await res.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task A_token_for_another_audience_is_401()
    {
        await using var app = await StartAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await GetAsync(app, TestJwt.Mint("lupira-tts", "lupira-comms-api-svc"))).StatusCode);
    }

    [Fact]
    public async Task An_expired_token_is_401()
    {
        await using var app = await StartAsync();

        var expired = TestJwt.Mint(Audience, "lupira-comms-api-svc", lifetime: TimeSpan.FromMinutes(-10));

        Assert.Equal(HttpStatusCode.Unauthorized, (await GetAsync(app, expired)).StatusCode);
    }
}
