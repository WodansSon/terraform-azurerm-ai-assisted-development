Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-019-EOF` as the final marker.

<a name="docs-ex-019"></a>

### DOCS-EX-019: Do not replace Terraform references with invented literals
- Example: [Resource][docs-resource-example]
- **Rule**: Repair missing references on the same managed resource page by restoring declarations ([DOCS-EX-003]), never by inventing literals. Preserve dependencies and adjacent notes under [DOCS-EX-004] and [DOCS-EX-018].
- **Exception**: Substitute a literal only when explicitly teaching that scenario and schema or implementation evidence proves its exact form and constraints ([DOCS-EX-010], [DOCS-EX-016], [DOCS-EX-021]). If the evidence is insufficient, preserve the reference and record the gap as an Observation under [DOCS-EVID-001].
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added after repeated docs-audit failure modes where undeclared references were replaced with invented strings instead of real declarations
  - Reinforces [DOCS-EX-003] and [DOCS-EX-021] with a concrete prohibited shortcut

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-003]: ./DOCS-EX-003.md#docs-ex-003
[DOCS-EX-004]: ./DOCS-EX-004.md#docs-ex-004
[DOCS-EX-010]: ./DOCS-EX-010.md#docs-ex-010
[DOCS-EX-016]: ./DOCS-EX-016.md#docs-ex-016
[DOCS-EX-018]: ./DOCS-EX-018.md#docs-ex-018
[DOCS-EX-021]: ./DOCS-EX-021.md#docs-ex-021

<!-- Cross-Document Section Anchors -->

[docs-resource-example]: ../../companions/documentation/resource.md#docs-resource-example

<!-- DOCS-EX-019-EOF -->
