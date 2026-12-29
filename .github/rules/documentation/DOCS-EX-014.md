Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-014-EOF` as the final marker.

<a name="docs-ex-014"></a>

### DOCS-EX-014: Avoid multiple examples when possible
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list]
- **Scope**: Resource, data source, list, and ephemeral pages.
- **Rule**: Avoid multiple examples unless a specific configuration is particularly difficult to configure.
- **Rule**: If many complex examples are needed, prefer using the repository `examples/` folder instead of expanding the docs page.
- **Rule**: List-resource docs may use multiple examples when they are showing distinct query scopes such as subscription-wide and narrowed query configurations.

<!-- Cross-Document Section Anchors -->

[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-EX-014-EOF -->
