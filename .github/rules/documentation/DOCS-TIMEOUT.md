Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule file to EOF and verify `DOCS-TIMEOUT-EOF` as the final marker.

<a name="docs-timeout-001"></a>

### DOCS-TIMEOUT-001: Duration readability
- Example: [Timeouts][docs-timeouts]
- **Rule**: Match the configurable default exactly. For positive whole-minute durations, use hours when divisible by 60, starting at `1 hour`. Otherwise keep minutes. Do not round, use decimal hours, or mix units.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider's `internal/tools/document-fmt/data/timeout.go` formats whole hours, including one. `internal/tools/document-fmt/rule/rule_s002_timeouts_section.go` checks the full line against that format. The linter's suggested fix and scaffold text are not the formatting rule.

<a name="docs-timeout-002"></a>

### DOCS-TIMEOUT-002: Timeouts link format
- Example: [Timeouts][docs-timeouts]
- **Rule**: For new resources, use `https://developer.hashicorp.com/terraform/language/resources/configure#define-operation-timeouts`.
- **Rule**: For existing resources, keep the legacy `https://www.terraform.io/language/resources/syntax#operation-timeouts` link to maintain consistency unless updating the section.

<a name="docs-timeout-003"></a>

### DOCS-TIMEOUT-003: New vs existing timeouts link enforcement
- Example: [Timeouts][docs-timeouts]
- **Rule**: If a documentation page is newly added, any Timeouts section must use the new developer.hashicorp.com link (see [DOCS-TIMEOUT-002]).
- **Auditor behavior**:
  - If you can determine the docs page is newly added from the available git context, treat a legacy link as an Issue.
  - If the page is existing/modified, treat a legacy link as allowed (no Issue).
  - If you cannot determine new vs existing from available context, record an Observation (not an Issue).

<!-- Contract Rule References -->

[DOCS-TIMEOUT-002]: ./DOCS-TIMEOUT.md#docs-timeout-002

<!-- Cross-Document Section Anchors -->

[docs-timeouts]: ../../companions/documentation/timeouts.md#docs-timeouts

<!-- DOCS-TIMEOUT-EOF -->
