namespace Lupira.Hosting.RateLimiting;

/// <summary>Binds <c>RateLimit</c>: the default budget and per-caller overrides keyed by client id or API key name.</summary>
public sealed class LupiraRateLimitOptions
{
    public const string SectionName = "RateLimit";

    public int? RequestsPerMinute { get; set; }

    public Dictionary<string, int> Clients { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    internal int LimitFor(string caller, int fallback) =>
        Clients.TryGetValue(caller, out var limit) ? limit : RequestsPerMinute ?? fallback;
}
