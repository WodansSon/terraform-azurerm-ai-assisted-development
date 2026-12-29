Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-003-EOF` as the final marker.

<a name="docs-ex-003"></a>

### DOCS-EX-003: Resource examples must be self-contained
- Example: [Resource][docs-resource-example]
- **Scope**: resource docs under `website/docs/r/**`.
- **Rule**: `Example Usage` must plan cleanly as copied. Include the functional setup of the resource's basic acceptance scenario, including its dependencies. Follow the actual configuration and helpers, not just a test name. Keep required inputs and prerequisites, not test harness setup, template substitutions, or unrelated optional features ([DOCS-EX-006], [DOCS-EX-008]).
- **Rule**: Resolve every Terraform reference in that configuration. Additional examples may reuse explicitly shared setup from `Example Usage`, not declarations from unrelated alternatives or tests. Repair missing declarations transitively under [DOCS-EX-020] without deleting the example or inventing literals.
- **Auditor behavior**: Identify the missing configuration prerequisite or broken reference. Accept equivalent working setup; a different label, a missing test, or an optional argument appearing in a test alone does not prove a defect. Apply [DOCS-EVID-001] to runtime version claims, missing version statements, and unverified requirements.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples` → `Resources` requires a clean plan, all references declared, and the basic test setup including dependencies. [`guide-new-resource.md`][guide-new-resource] illustrates adapting the test configuration for publication.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-006]: ./DOCS-EX-006.md#docs-ex-006
[DOCS-EX-008]: ./DOCS-EX-008.md#docs-ex-008
[DOCS-EX-020]: ./DOCS-EX-020.md#docs-ex-020

<!-- Cross-Document Section Anchors -->

[docs-resource-example]: ../../companions/documentation/resource.md#docs-resource-example

<!-- External Sources and Examples -->

[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-EX-003-EOF -->
