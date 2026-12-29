Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-FM-004-EOF` as the final marker.

<a name="docs-fm-004"></a>

### DOCS-FM-004: Frontmatter `description` must match the doc type summary style
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: For managed resources, data sources, list resources, and ephemeral resources, the YAML `description` MUST be a short summary sentence in the style defined by [DOCS-WORD-003]. Compare content, not Markdown emphasis or line wrapping in YAML.

<!-- Contract Rule References -->

[DOCS-WORD-003]: ./DOCS-WORD-003.md#docs-word-003

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral
[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-FM-004-EOF -->
