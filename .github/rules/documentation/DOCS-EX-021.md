Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-021-EOF` as the final marker.

<a name="docs-ex-021"></a>

### DOCS-EX-021: Preserve reference semantics in examples
- Example: [Resource][docs-resource-example]
- **Rule**: Preserve reference intent in managed resource examples. Switch between a reference and a literal in either direction only when schema or implementation evidence proves the replacement correct and intended. For missing references apply [DOCS-EX-019] and [DOCS-EX-020]. Record uncertainty as an Observation under [DOCS-EVID-001].
- **Provenance**: Local safeguard.
- **Evidence**:
  - A plausible literal can change both the value and Terraform's dependency graph.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-019]: ./DOCS-EX-019.md#docs-ex-019
[DOCS-EX-020]: ./DOCS-EX-020.md#docs-ex-020

<!-- Cross-Document Section Anchors -->

[docs-resource-example]: ../../companions/documentation/resource.md#docs-resource-example

<!-- DOCS-EX-021-EOF -->
