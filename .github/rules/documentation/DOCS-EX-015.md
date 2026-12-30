Part of the [owning contract](../../contracts/documentation.md). Read this rule to EOF and verify `DOCS-EX-015-EOF` as the final marker.

<a name="docs-ex-015"></a>

### DOCS-EX-015: Deterministic example name value derivation (nit-level)
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [Values][docs-behavior]
- **Scope**: Example Terraform configuration blocks (`## Example*`).
- **Rule**: For new or renamed literal names use the prefix in [DOCS-EX-007] plus the full Terraform type of the object being named, removing `azurerm_` and replacing underscores with hyphens. Use each block's own type, including scaffolding. For a lookup argument naming another object, use that object's verified type.
- **Writer behavior**: Preserve references, distinct objects and lookup targets. Do not rename a valid literal for an unrelated edit.
- **Fallback**: If the preferred name is invalid, apply only proven character and casing transformations. Prefer `-`, then `_`, then no separator when separators are forbidden. Truncate from the right to the maximum or pad to the minimum with valid characters, preferring `1`, otherwise `a` where allowed. If the constraints are unknown or cannot be satisfied deterministically, do not guess ([DOCS-EVID-001]).
- **Severity**: this is a nit-level compliance rule and must not, by itself, make a page invalid.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to make example-name fixes deterministic across [`/aztf-code-review-docs`](../../skills/aztf-code-review-docs/SKILL.md) and [`docs-writer`](../../skills/docs-writer/SKILL.md)
  - Helps avoid ad hoc renames that vary from run to run when multiple valid-looking names are possible

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-007]: ./DOCS-EX-007.md#docs-ex-007

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- DOCS-EX-015-EOF -->
