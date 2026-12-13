namespace Lupira.Hosting.OpenApi.UnitTests;

public sealed class WidgetHistoryDto
{
    public required DateTimeOffset[] Array { get; set; }

    public required IReadOnlyList<DateTimeOffset> ReadOnlyList { get; set; }

    public required IList<DateTimeOffset> MutableList { get; set; }

    public required List<DateTimeOffset> ConcreteList { get; set; }

    public required IEnumerable<DateTimeOffset> Sequence { get; set; }

    public required DateTimeOffset?[] ArrayOfNullable { get; set; }

    public required IReadOnlyList<DateTimeOffset?> ListOfNullable { get; set; }
}
