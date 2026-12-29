Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-NOTE-002-EOF` as the final marker.

<a name="docs-note-002"></a>

### DOCS-NOTE-002: Required conditional notes must be documented
- Example: [Values][docs-behavior], [Write-only inputs][docs-secrets]
- **Rule**: In resource docs, document cross-field requirements that affect valid configuration as notes. Follow schema constraints, diff-time validation, and implicit compatibility checks. Distinguish an omitted block, an empty block, and explicit `false` or `0` where the implementation treats them differently. Verify each nested condition independently. For other page types apply [DOCS-NOTE-009].
- **Rule**: If a note claims a requirement (e.g. ordering/`depends_on`), the example must match it.

<!-- Contract Rule References -->

[DOCS-NOTE-009]: ./DOCS-NOTE-009.md#docs-note-009

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-secrets]: ../../companions/documentation/secrets.md#docs-secrets

<!-- DOCS-NOTE-002-EOF -->
