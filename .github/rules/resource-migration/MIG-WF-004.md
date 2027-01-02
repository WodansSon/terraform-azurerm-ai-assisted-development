Part of the [owning contract](../../contracts/resource-migration.md). Read this rule to EOF and verify `MIG-WF-004-EOF` as the final marker.

<a name="mig-wf-004"></a>

### MIG-WF-004: Validate the result against the baseline

- Example: [Compare behavior after a typed package move][migration-typed-move]
- Re-resolve the edited registrations and repeat each applicable comparison with the same configuration, prior state, provider mode and service response. Compare effective results, not field counts. Verify that local work survived moves and regeneration. Check for lost callers, stale references, unrelated edits and changed test selection.
- Verify the resulting package and Terraform SDK against the selected mode. An unintended SDK change during a layout move is a regression, not a wrapper adaptation.
- Leave provider-wide unused-code analysis to [HashiCorp CI][provider-ci]. Do not run it, wait for it or count it as an outstanding migration check.
- Compare List and Resource Identity with the baseline. Record **Preserved** for verified continuity and **Regression** for a proven migration-induced loss. For a previously absent List, record an **Observation** explaining feasible follow-up, missing prerequisites or a verified API limitation. For unresolved enumeration support, record a **Concern** naming the missing evidence. Neither blocks migration. An unverified existing binding is **Not verified**, not a missing feature.
- For replaced Azure clients, compare the actual request builders and final state under [IMPL-SCHEMA-006B]. Verify the endpoint, scope, API version, payload, response and error handling, pagination and polling where applicable. Record client replacements and retentions separately from the Terraform SDK decision.
- Run applicable permitted generation, compilation and focused tests against the affected packages. Verify the intended scenarios actually ran under [TEST-RUN-001]. Record commands, scope, results and limitations. Distinguish static comparison, local execution, live acceptance and prior-state verification.
- Correct migration-induced failures within scope and repeat affected comparisons. Stop on unresolved failures or regressions. Missing permission, unavailable tooling, skips and unmatched tests leave verification outstanding, not passed.

- **Provenance**: Local safeguard.
- **Evidence**:
  - [Provider CI][provider-ci] already owns repository-wide analysis. Repeating it for each migration would modify and regenerate files outside the affected packages.
  - The [typed wrapper][create-wrapper] reuses the write context. A successful build cannot establish the number of refreshes or their remaining budget. [TEST-RUN-001] distinguishes a passing scenario from a successful command.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006B]: ../implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[TEST-RUN-001]: ../testing/TEST-RUN-001.md#test-run-001

<!-- Cross-Document Section Anchors -->

[migration-typed-move]: ../../companions/resource-migration/resource-migration.md#migration-typed-move

<!-- External Sources and Examples -->

[create-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L57-L66
[provider-ci]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-checks-combined.yaml#L612-L638#L41-L66

<!-- MIG-WF-004-EOF -->
