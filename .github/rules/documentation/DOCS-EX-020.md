Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-020-EOF` as the final marker.

<a name="docs-ex-020"></a>

### DOCS-EX-020: Example self-containedness must be transitive
- Example: [Resource][docs-resource-example]
- **Rule**: For each missing resource, data source or module in a managed resource example, add its required inputs and blocks ([DOCS-EX-011]). Resolve every new reference in that example or its shared setup until none remain undeclared. If evidence runs out, record an Observation under [DOCS-EVID-001] rather than guessing.
- **Provenance**: Local safeguard.
- **Evidence**:
  - A first-level declaration can itself introduce dependencies that prevent a clean plan.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-011]: ./DOCS-EX-011.md#docs-ex-011

<!-- Cross-Document Section Anchors -->

[docs-resource-example]: ../../companions/documentation/resource.md#docs-resource-example

<!-- DOCS-EX-020-EOF -->
