# Changelog

## 2.0.0
- Targets .NET 11 only: Npgsql 9.0.5, the line Marten 9 uses.

## 1.0.0
- `PartitionManager(schema)`: `EnsureAsync`, `EnsureRangeAsync`, `DropExpiredAsync`; `PartitionInterval` (Weekly, Monday-aligned; Monthly). Lifted from the identical Location and Health copies, with the schema as a constructor argument.
