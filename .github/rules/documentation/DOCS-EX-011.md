Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-011-EOF` as the final marker.

<a name="docs-ex-011"></a>

### DOCS-EX-011: Examples must include all schema required arguments
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: Each Example Terraform configuration block for the primary object being documented must include all schema required arguments/blocks for that object.
- **Rationale**: examples must be copy/pasteable and should not fail due to missing required inputs.

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral
[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-EX-011-EOF -->
