Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-006-EOF` as the final marker.

<a name="test-wf-006"></a>

### TEST-WF-006: Justify each new unit test by the provider behavior it protects
- Rule: Before adding tests, consult the checkout's acceptance testing reference. Identify the provider decision that could regress and what existing tests already prove. Use real Terraform scenarios for resource and data source behavior. Keep the framework unit tests required by [TEST-WF-005] for provider-defined functions.
- Rule: Do not add unit tests that merely repeat schema declarations, verify SDK functions or their diagnostics, or exercise CRUD or expand/flatten with mocked clients and hardcoded API request or response bodies. A justification comment cannot make such a test useful.
- Rule: For each new unit test, include a comment in the unit test file explaining [why that coverage is needed][tests-unit]. Name the provider behavior or regression, not just what the test calls. A descriptive test name or a PR explanation alone does not satisfy this requirement.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - The provider's [AGENTS.md, Tests][provider-test-guidance] requires the rationale and identifies rejected tests. [`reference-acceptance-testing.md`][reference-acceptance-testing] illustrates Terraform scenarios for resources and data sources.

<!-- Contract Rule References -->

[TEST-WF-005]: ./TEST-WF-005.md#test-wf-005

<!-- Cross-Document Section Anchors -->

[tests-unit]: ../../companions/testing/testing-unit.md#tests-unit

<!-- External Sources and Examples -->

[provider-test-guidance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/AGENTS.md#tests
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-WF-006-EOF -->
