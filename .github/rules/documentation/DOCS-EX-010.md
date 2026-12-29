Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-010-EOF` as the final marker.

<a name="docs-ex-010"></a>

### DOCS-EX-010: Example values must satisfy schema/implementation constraints
- Example: [Values][docs-behavior], [Variants][docs-variants]
- **Rule**: Satisfy schema validators and enforceable diff-time constraints. Preserve proven field names, key spelling, casing and literal shape. Do not infer them from SDK or API names or guess valid values ([DOCS-EVID-001]).
- **Rule**: Compare map and object keys directly against local implementation or acceptance-test HCL for the same Terraform argument. A spelling or case mismatch is invalid. Matching acceptance-test evidence suffices without separate API proof.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-variants]: ../../companions/documentation/behavior.md#docs-variants

<!-- DOCS-EX-010-EOF -->
