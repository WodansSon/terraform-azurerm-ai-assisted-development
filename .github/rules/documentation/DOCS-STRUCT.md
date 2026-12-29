Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule file to EOF and verify `DOCS-STRUCT-EOF` as the final marker.

<a name="docs-struct-001"></a>

### DOCS-STRUCT-001: Required sections by doc type
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: Require `Example Usage` on all four page types. Require `Arguments Reference` for managed resources and data sources, singular `Argument Reference` for List and ephemeral resources. Require `Attributes Reference` except on List pages. Require `Import` for managed resources and prohibit it on the other three.

<a name="docs-struct-002"></a>

### DOCS-STRUCT-002: Section order
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: Resource and data source docs use: Examples before Arguments, then Attributes, then Timeouts (if present), then Import (resources).
- **Rule**: List-resource docs use: `Example Usage` before `Argument Reference`, followed by any optional follow-on sections that are evidence-backed for the list resource.
- **Rule**: Ephemeral-resource docs use: required runtime-support note, summary sentence, `Example Usage`, `Argument Reference`, then `Attributes Reference`.

<a name="docs-struct-003"></a>

### DOCS-STRUCT-003: Timeouts section presence
- Example: [Timeouts][docs-timeouts]
- **Rule**: Include a `Timeouts` section only when the schema defines timeouts for the object.
- **Rule**: In resource and data source docs, list the operations the schema exposes as configurable timeouts, with their actual defaults where defined. A lifecycle method or an internal polling deadline alone is not evidence of a configurable timeout.

<a name="docs-struct-004"></a>

### DOCS-STRUCT-004: Document title heading by doc type
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Resources** (`website/docs/r/**`): the top-level heading must be `# azurerm_<name>`.
- **Data sources** (`website/docs/d/**`): the top-level heading must be `# Data Source: azurerm_<name>`.
- **List resources** (`website/docs/list-resources/**`): the top-level heading must be `# List resource: azurerm_<name>`.
- **Ephemeral resources** (`website/docs/ephemeral-resources/**`): the top-level heading must be `# Ephemeral: azurerm_<name>`.

<a name="docs-struct-005"></a>

### DOCS-STRUCT-005: Summary sentence must appear directly below the title
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: For the page types in [DOCS-STRUCT-006], place a short summary sentence in the style required by [DOCS-WORD-003] immediately below the heading or immediately after any required runtime-support note.

<a name="docs-struct-006"></a>

### DOCS-STRUCT-006: Resource and data source paths must match the Terraform type suffix
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: For `azurerm_<name>`, use `website/docs/<directory>/<name>.html.markdown` with the exact Terraform type suffix. Use `r` for resources, `d` for data sources, `list-resources` for List and `ephemeral-resources` for ephemeral pages.

<a name="docs-struct-007"></a>

### DOCS-STRUCT-007: Ephemeral-resource runtime support note
- Example: [Ephemeral][docs-ephemeral]
- **Scope**: ephemeral-resource docs under `website/docs/ephemeral-resources/**`.
- **Rule**: Ephemeral-resource docs MUST include the exact runtime-support note `~> **Note:** Ephemeral Resources are supported in Terraform 1.10 and later.` immediately below the title and before the summary sentence.

<!-- Contract Rule References -->

[DOCS-STRUCT-006]: ./DOCS-STRUCT.md#docs-struct-006
[DOCS-WORD-003]: ./DOCS-WORD-003.md#docs-word-003

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral
[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template
[docs-timeouts]: ../../companions/documentation/timeouts.md#docs-timeouts

<!-- DOCS-STRUCT-EOF -->
