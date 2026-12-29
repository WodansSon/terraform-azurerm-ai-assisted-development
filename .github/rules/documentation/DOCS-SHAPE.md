Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule file to EOF and verify `DOCS-SHAPE-EOF` as the final marker.

<a name="docs-shape-001"></a>

### DOCS-SHAPE-001: Block vs inline vs map parity
- Example: [Fields][docs-field-order]
- **Rule**: Match the schema: document blocks with their nested fields under [DOCS-SHAPE-002], maps as maps and scalars inline without subfields. Distinguish singleton and repeated blocks. Never index a set; before indexing a list verify that the configuration returns the referenced child.

<a name="docs-shape-002"></a>

### DOCS-SHAPE-002: Block placement and phrasing by section
- Example: [Fields][docs-field-order]
- **Rule**: Block arguments belong under `## Arguments Reference`.
  - Bullet: ``* `<block>` - (Optional) A `<block>` block as defined below.`` (use `(Required)` when required)
  - Subsection heading: `A `<block>` block supports the following:`
- **Rule**: Block attributes belong under `## Attributes Reference`.
  - Bullet: ``* `<block>` - A `<block>` block as defined below.``
  - Subsection heading: `A `<block>` block exports the following:`

<a name="docs-shape-003"></a>

### DOCS-SHAPE-003: Indefinite article for block headings
- Example: [Fields][docs-field-order]
- **Rule**: Use `An` when the block name starts with `a`, `e`, `i`, `o`, or `u` (after stripping backticks); otherwise use `A`.

<a name="docs-shape-004"></a>

### DOCS-SHAPE-004: Block subsections placement and ordering
- Example: [Fields][docs-field-order]
- **Rule**: Block subsections must appear after all top-level bullets for their section.
- **Rule**: When multiple block subsections exist within a section, they must be ordered alphabetically by block name.

<a name="docs-shape-005"></a>

### DOCS-SHAPE-005: Primitive list/set parity
- Example: [Fields][docs-field-order]
- **Rule**: Describe a list or set of primitives as that collection of values, never as a block with named subfields.

<a name="docs-shape-006"></a>

### DOCS-SHAPE-006: Nested block argument ordering (Arguments Reference)
- Example: [Fields][docs-field-order]
- **Scope**: nested field bullets inside a block subsection under `## Arguments Reference` (i.e. under `A `<block>` block supports the following:`).
- **Rule**: In each block, list required arguments alphabetically, then optional arguments alphabetically. Do not apply top-level ID, `location`, or `tags` exceptions inside a block.
- **Rule**: Required vs optional MUST be derived from the nested schema (do not guess).
- **Rule**: Any note blocks that apply to a nested field MUST remain directly attached to that field when reordering.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Block Arguments` specifies two alphabetical groups.

<a name="docs-shape-007"></a>

### DOCS-SHAPE-007: Directional block references must match subsection position
- Example: [Fields][docs-field-order]
- **Rule**: Inside a block subsection, use `as defined above` for directional references to earlier blocks in the same section and `as defined below` for later ones. Top-level block bullets always use `as defined below`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to make subsection cross-references deterministic after block reordering
  - Enforced by this repository's docs contract rather than a clearly codified upstream wording rule

<a name="docs-shape-008"></a>

### DOCS-SHAPE-008: Block subsection separators
- Example: [Fields][docs-field-order]
- **Scope**: `## Arguments Reference` and `## Attributes Reference`.
- **Rule**: Insert `---` immediately before the first block subsection and between adjacent subsections, never between ordinary top-level bullets.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to keep nested block sections visually stable and patch-ready during audits
  - Companion guidance and audits in this repository rely on this separator pattern for consistent rewrites

<!-- Contract Rule References -->

[DOCS-SHAPE-002]: ./DOCS-SHAPE.md#docs-shape-002

<!-- Cross-Document Section Anchors -->

[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-SHAPE-EOF -->
