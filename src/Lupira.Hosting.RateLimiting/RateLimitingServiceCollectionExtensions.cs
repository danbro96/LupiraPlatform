using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Lupira.Hosting.RateLimiting;

public static class RateLimitingServiceCollectionExtensions
{
    /// <summary>One token bucket per caller per minute; callers with no override get <c>RateLimit:RequestsPerMinute</c>, else <paramref name="defaultRequestsPerMinute"/>.</summary>
    public static IServiceCollection AddLupiraRateLimiter(
        this IServiceCollection services, IConfiguration configuration, int defaultRequestsPerMinute)
    {
        return services.AddRateLimiter(o =>
        {
            var options = configuration.GetSection(LupiraRateLimitOptions.SectionName).Get<LupiraRateLimitOptions>() ?? new();
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            {
                var caller = RateLimitPartitionKey.For(context);
                var limit = options.LimitFor(caller, defaultRequestsPerMinute);
                return RateLimitPartition.GetTokenBucketLimiter(caller, _ => new TokenBucketRateLimiterOptions
                {
                    TokenLimit = limit,
                    TokensPerPeriod = limit,
                    ReplenishmentPeriod = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                    AutoReplenishment = true,
                });
            });
        });
    }
}
