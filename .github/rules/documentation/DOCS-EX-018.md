Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-018-EOF` as the final marker.

<a name="docs-ex-018"></a>

### DOCS-EX-018: Preserve example-adjacent notes when rewriting examples
- Example: [Dependencies][docs-dependencies]
- **Scope**: notes immediately above or directly associated with a Terraform configuration block under headings that start with `Example`.
- **Rule**: Preserve notes explaining required sequencing or validation. If the example changes, correct any inaccurate note against the evidence rather than deleting it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Configuration alone may not explain why a dependency or validation step is required.

<!-- Cross-Document Section Anchors -->

[docs-dependencies]: ../../companions/documentation/shared/dependencies.md#docs-dependencies

<!-- DOCS-EX-018-EOF -->
