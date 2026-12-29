Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule file to EOF and verify `DOCS-ATTR-EOF` as the final marker.

<a name="docs-attr-001"></a>

### DOCS-ATTR-001: Attributes ordering
- Example: [Fields][docs-field-order]
- **Rule**: At the top level, list `id` first when exported, then all other attributes alphabetically. For block contents use [DOCS-ATTR-005].

<a name="docs-attr-002"></a>

### DOCS-ATTR-002: Computed attribute coverage
- Example: [Fields][docs-field-order]
- **Rule**: Computed attributes surfaced by the schema should be documented.

<a name="docs-attr-003"></a>

### DOCS-ATTR-003: Attribute descriptions must not include defaults/enums
- Example: [Fields][docs-field-order], [Values][docs-behavior]
- **Rule**: Attribute descriptions should be concise and must not include possible values or default values (those belong in Arguments Reference).
- **Rule**: Attribute descriptions must not use lifecycle, mutation, or import wording (for example `Creates`, `Updates`, `Deletes`, `Import`, or ForceNew wording); they should describe exported data only.

<a name="docs-attr-004"></a>

### DOCS-ATTR-004: Do not special-case common fields in Attributes Reference
- Example: [Fields][docs-field-order]
- **Rule**: Do not special-case `name`, `resource_group_name`, `location`, or `tags` under `## Attributes Reference`.
- **Rule**: Apply [DOCS-ATTR-001] to top-level bullets and [DOCS-ATTR-005] independently within each block.

<a name="docs-attr-005"></a>

### DOCS-ATTR-005: Nested block attribute ordering (Attributes Reference)
- Example: [Fields][docs-field-order]
- **Scope**: nested attribute bullets inside a block subsection under `## Attributes Reference` (i.e. under `A `<block>` block exports the following:`).
- **Rule**: Sort all nested attributes alphabetically within each block, including `id`.
- **Rule**: Any note blocks that apply to a nested attribute MUST remain directly attached to that attribute when reordering.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Block Attributes` orders each subsection independently of the top-level list.

<!-- Contract Rule References -->

[DOCS-ATTR-001]: ./DOCS-ATTR.md#docs-attr-001
[DOCS-ATTR-005]: ./DOCS-ATTR.md#docs-attr-005

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-ATTR-EOF -->
