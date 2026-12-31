Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-PATCH-001-EOF` as the final marker.

<a name="impl-patch-001"></a>

### IMPL-PATCH-001: Explicitly disable features in PATCH flows
- Example: [Clearing a retained policy][azure-patch]
- Rule: When Azure PATCH behavior preserves omitted values, do not rely on omission to disable a feature.
- Rule: Return complete structures with explicit disabled state where needed to clear residual state reliably.

<!-- Cross-Document Section Anchors -->

[azure-patch]: ../../companions/implementation/azure-patterns.md#azure-patch

<!-- IMPL-PATCH-001-EOF -->
