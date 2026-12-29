Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-016-EOF` as the final marker.

<a name="docs-ex-016"></a>

### DOCS-EX-016: Example values must respect ValidateFunc constraints
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [Values][docs-behavior]
- **Scope**: Example Terraform configuration blocks (`## Example*`).
- **Rule**: If schema/implementation evidence constrains a string value (for example via `ValidateFunc`, regex, length bounds, charset restrictions, or an enum), any example value violating that constraint is invalid and must be fixed.

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-EX-016-EOF -->
