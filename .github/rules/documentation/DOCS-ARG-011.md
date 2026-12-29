Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-011-EOF` as the final marker.

<a name="docs-arg-011"></a>

### DOCS-ARG-011: Argument bullet concision is semantic, not numeric
- Example: [Fields][docs-field-order]
- **Rule**: Keep the definition and applicable possible values, ranges, defaults and standard ForceNew sentence in the bullet. Judge content, never sentence count.
- **Rule**: On managed resource pages move supplemental caveats, conditional requirements, setup, rationale, examples, external guidance and extended explanations to a note immediately below the field, not a separate section. Apply [DOCS-NOTE-001], [DOCS-NOTE-003] and [DOCS-NOTE-005]. On other pages keep fields definitional without notes ([DOCS-NOTE-009]).
- **Auditor behavior**: Identify the specific non-core text to move or remove before raising an Issue.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Descriptions` requires concise descriptions and directs additional detail into notes
  - That same guidance requires standard sentences for constrained possible values, defaults, and ForceNew behavior, and its examples show multiple required semantic sentences remaining in argument bullets
  - The [field examples][docs-field-order] distinguish core semantics from supplemental caveats.

<!-- Contract Rule References -->

[DOCS-NOTE-001]: ./DOCS-NOTE-001.md#docs-note-001
[DOCS-NOTE-003]: ./DOCS-NOTE-003.md#docs-note-003
[DOCS-NOTE-005]: ./DOCS-NOTE-005.md#docs-note-005
[DOCS-NOTE-009]: ./DOCS-NOTE-009.md#docs-note-009

<!-- Cross-Document Section Anchors -->

[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-ARG-011-EOF -->
