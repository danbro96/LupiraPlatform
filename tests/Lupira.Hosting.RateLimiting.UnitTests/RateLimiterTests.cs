using System.Net;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Lupira.Hosting.RateLimiting.UnitTests;

public sealed class RateLimiterTests
{
    private const string AzpHeader = "X-Test-Azp";
    private const string NameHeader = "X-Test-Name";

    private static async Task<WebApplication> StartAsync(Dictionary<string, string?> config, int defaultRequestsPerMinute)
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseTestServer();
        builder.Configuration.AddInMemoryCollection(config);
        builder.Services.AddLupiraRateLimiter(builder.Configuration, defaultRequestsPerMinute);
        var app = builder.Build();
        app.Use((context, next) =>
        {
            var claims = new List<Claim>();
            if (context.Request.Headers.TryGetValue(AzpHeader, out var azp)) claims.Add(new Claim("azp", azp.ToString()));
            if (context.Request.Headers.TryGetValue(NameHeader, out var name)) claims.Add(new Claim(ClaimTypes.Name, name.ToString()));
            if (claims.Count > 0) context.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "test"));
            return next(context);
        });
        app.UseRateLimiter();
        app.MapGet("/", () => TypedResults.Ok());
        await app.StartAsync();
        return app;
    }

    private static async Task<HttpStatusCode[]> SendAsync(WebApplication app, int count, string? header = null, string? value = null)
    {
        var client = app.GetTestClient();
        var results = new HttpStatusCode[count];
        for (var i = 0; i < count; i++)
        {
            var request = new HttpRequestMessage(HttpMethod.Get, "/");
            if (header is not null) request.Headers.Add(header, value);
            results[i] = (await client.SendAsync(request)).StatusCode;
        }

        return results;
    }

    [Fact]
    public async Task Each_service_client_gets_its_own_bucket_and_override()
    {
        await using var app = await StartAsync(new() { ["RateLimit:Clients:lupira-a-svc"] = "2" }, defaultRequestsPerMinute: 5);

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.TooManyRequests], await SendAsync(app, 3, AzpHeader, "lupira-a-svc"));
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(app, 1, AzpHeader, "lupira-b-svc"))[0]);
    }

    [Fact]
    public async Task An_api_key_name_partitions_when_there_is_no_azp()
    {
        await using var app = await StartAsync(new() { ["RateLimit:Clients:third-party"] = "1" }, defaultRequestsPerMinute: 5);

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.TooManyRequests], await SendAsync(app, 2, NameHeader, "third-party"));
    }

    [Fact]
    public async Task Configured_default_wins_over_the_code_default()
    {
        await using var app = await StartAsync(new() { ["RateLimit:RequestsPerMinute"] = "1" }, defaultRequestsPerMinute: 5);

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.TooManyRequests], await SendAsync(app, 2, AzpHeader, "lupira-c-svc"));
    }

    [Fact]
    public async Task Code_default_applies_without_configuration()
    {
        await using var app = await StartAsync([], defaultRequestsPerMinute: 2);

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.TooManyRequests], await SendAsync(app, 3));
    }

    [Fact]
    public void Azp_takes_precedence_over_the_identity_name()
    {
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("azp", "lupira-a-svc"), new Claim(ClaimTypes.Name, "member")], "test")),
        };

        Assert.Equal("lupira-a-svc", RateLimitPartitionKey.For(context));
    }
}
