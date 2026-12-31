Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-EVID-001-EOF` as the final marker.

<a name="impl-evid-001"></a>

### IMPL-EVID-001: Do not guess API model structure
- Example: [SDK model assumptions][impl-mapping]
- Rule: Do not guess field types, required properties, enum values, or nested shapes when mapping provider schema to Azure SDK/client models.
- Rule: Verify those details from provider code, generated clients, SDK models, or other evidence in the owning contract's hierarchy before implementing them.

<!-- Cross-Document Section Anchors -->

[impl-mapping]: ../../companions/implementation/implementation-mapping.md#impl-mapping

<!-- IMPL-EVID-001-EOF -->
