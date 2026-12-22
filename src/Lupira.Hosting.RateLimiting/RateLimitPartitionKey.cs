using Microsoft.AspNetCore.Http;

namespace Lupira.Hosting.RateLimiting;

internal static class RateLimitPartitionKey
{
    public const string AuthorizedPartyClaim = "azp";

    public static string For(HttpContext context)
    {
        if (context.User.FindFirst(AuthorizedPartyClaim)?.Value is { Length: > 0 } client) return client;
        if (context.User.Identity?.Name is { Length: > 0 } name) return name;
        return context.Connection.RemoteIpAddress?.ToString() ?? "anon";
    }
}
