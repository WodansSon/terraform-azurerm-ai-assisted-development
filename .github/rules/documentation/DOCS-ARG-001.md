Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-001-EOF` as the final marker.

<a name="docs-arg-001"></a>

### DOCS-ARG-001: Schema parity (no invented or missing fields)
- Example: [Fields][docs-field-order], [Values][docs-behavior]
- **Rule**: Use exact public keys in arguments, blocks, nested fields, attributes, references, and examples. Keep shipped abbreviations and use the actual spelling of new keys. Never expand a key in HCL to satisfy a naming preference. Apply [DOCS-DEPR-*][docs-depr-rules] to proven transitions, not abbreviations or package moves.
- **Rule**: Docs must cover schema-exposed arguments/blocks that materially affect configuration validity.

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-depr-rules]: ../../instructions/documentation-compliance-contract.instructions.md#docs-depr-rules
[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order

<!-- DOCS-ARG-001-EOF -->
