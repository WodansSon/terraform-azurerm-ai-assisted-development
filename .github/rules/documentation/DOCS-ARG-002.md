Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-002-EOF` as the final marker.

<a name="docs-arg-002"></a>

### DOCS-ARG-002: Required vs optional ordering
- Example: [Fields][docs-field-order]
- **Scope**: Top-level Arguments Reference on resource and data source pages, typed or untyped. A child object has its own top-level list. Use [DOCS-SHAPE-006] inside blocks.
- **Rule**: After resolving [DOCS-DEPR-*][docs-depr-rules], list each configurable argument or block except `tags` once, in the first applicable group. Keep attached notes with their bullets. Exclude computed-only outputs.
  1) arguments that form this resource or data source's own ID, as verified under [DOCS-ARG-010]. List the argument supplying the last user-specified ID segment first (for example, `name` then `resource_group_name`, or `name` then `parent_resource_id`).
  2) `location`, if it is an argument and was not already listed
  3) remaining required arguments (alphabetical)
  4) optional arguments (alphabetical)
- **Rule**: When `tags` is an argument, list it last in the Arguments Reference.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Ordering`
  - That guidance defines ID-segment ordering, `location`, required arguments, then optional arguments with `tags` last

<!-- Contract Rule References -->

[DOCS-ARG-010]: ./DOCS-ARG-010.md#docs-arg-010
[DOCS-SHAPE-006]: ./DOCS-SHAPE.md#docs-shape-006

<!-- Cross-Document Section Anchors -->

[docs-depr-rules]: ../../instructions/documentation-compliance-contract.instructions.md#docs-depr-rules
[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-ARG-002-EOF -->
