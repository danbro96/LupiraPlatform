using System.Text.Json;
using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace Lupira.Hosting.OpenApi;

internal sealed class LupiraSchemaTransformer(LupiraOpenApiOptions options) : IOpenApiSchemaTransformer
{
    public Task TransformAsync(
        OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (options.DateTimeOffsetAsString)
        {
            var info = context.JsonTypeInfo;
            if (IsInstant(info.Type))
                AsInstant(schema, info.Type);
            else if (info.Kind == JsonTypeInfoKind.Enumerable && IsInstant(info.ElementType))
                schema.Items = AsInstant(new OpenApiSchema(), info.ElementType!);
        }

        if (options.DropNullEnumMembers && schema.Enum is { Count: > 0 } members)
        {
            for (var i = members.Count - 1; i >= 0; i--)
            {
                if (members[i] is null || members[i]!.GetValueKind() == JsonValueKind.Null)
                    members.RemoveAt(i);
            }
        }

        return Task.CompletedTask;
    }

    private static bool IsInstant(Type? type) => type == typeof(DateTimeOffset) || type == typeof(DateTimeOffset?);

    private static OpenApiSchema AsInstant(OpenApiSchema schema, Type type)
    {
        schema.Type = type == typeof(DateTimeOffset?)
            ? JsonSchemaType.String | JsonSchemaType.Null
            : JsonSchemaType.String;
        schema.Format = "date-time";
        return schema;
    }
}
