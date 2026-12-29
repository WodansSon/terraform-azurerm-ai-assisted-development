Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-WORD-006-EOF` as the final marker.

<a name="docs-word-006"></a>

### DOCS-WORD-006: Use the canonical resource name in section prose
- Example: [Resource][docs-resource-template], [Fields][docs-field-order]
- **Scope**: resource docs under `website/docs/r/**`.
- **Rule**: When referring to the documented resource in `Attributes Reference`, `Timeouts` and `Import`, use the complete singular resource noun phrase from the summary, not a broader service name.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent generic service-object wording drift in `Attributes Reference`, `Timeouts`, and `Import`
  - Enforced through this repository's docs contract rather than a clearly codified upstream wording rule

<!-- Cross-Document Section Anchors -->

[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-WORD-006-EOF -->
