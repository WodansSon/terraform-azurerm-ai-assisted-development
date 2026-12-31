Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-002A-EOF` as the final marker.

<a name="test-wf-002a"></a>

### TEST-WF-002A: Use resource-specific `preCheck` helpers for optional prerequisites
- Rule: Identify the externally supplied inputs each scenario needs beyond the framework requirements. These can include shared infrastructure, service access or account details. Do not require an environment setting for something the test provisions itself.
- Rule: For new checks, use a [receiver method][tests-precheck] named `preCheck(t *testing.T)` on the test helper, not a package function or repeated inline checks. Call it near the start of each dependent test, before building the configuration or starting setup that needs the input.
- Rule: When a scenario needs additional inputs, give it a specialized receiver method that calls `r.preCheck(t)` for the shared prerequisites first, then checks only the extras. Call the specialized method instead of passing a scenario flag to the common helper. Do not gate independent cases on those extras.
- Rule: Check the settings the scenario actually consumes, directly or through populated fields. Use `t.Skip` or `t.Skipf` when an optional prerequisite is missing, identifying the missing input without displaying its value. Presence does not establish remote existence or access. Do not turn operational failures into skips.
- Rule: Preserve working equivalent checks during unrelated maintenance. Existing variations do not set the pattern for new helpers.
- Rule: Keep `preCheck` close to the tests that call it, commonly after the `TestAcc...` functions and before the `Exists` or `Destroy` helpers.
- Rule: Leave global authentication and location checks to the framework's `acceptance.PreCheck`. Do not repeat them in resource-specific helpers or turn a missing global requirement into a skip. See [TEST-RUN-001] for execution prerequisites.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-acceptance-testing.md`][reference-acceptance-testing] under `PreCheck Helpers`
  - Compare a [dependent test][fixture-case] and its [DNS settings][fixture-precheck] with [account inputs][account-inputs] checked on the [test receiver][account-precheck]. The [certificate scenario][certificate-case] calls a [specialized helper][certificate-precheck]. Prescribing that extension for new checks and preserving existing equivalents during maintenance are toolkit choices.

<!-- Contract Rule References -->

[TEST-RUN-001]: ./TEST-RUN-001.md#test-run-001

<!-- Cross-Document Section Anchors -->

[tests-precheck]: ../../companions/testing/testing-prerequisites.md#tests-precheck

<!-- External Sources and Examples -->

[account-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dynatrace/resources/dynatrace_monitor/resource_test.go#L36
[account-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dynatrace/resources/dynatrace_monitor/resource_test.go#L125
[certificate-case]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_endpoint_custom_domain/resource_test.go#L120
[certificate-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_endpoint_custom_domain/resource_test.go#L213
[fixture-case]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/resource_test.go#L37
[fixture-precheck]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/resource_test.go#L113
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-WF-002A-EOF -->
