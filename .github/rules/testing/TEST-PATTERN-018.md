Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-018-EOF` as the final marker.

<a name="test-pattern-018"></a>

### TEST-PATTERN-018: Distinguish rolling regression checks from pinned migrations
- Rule: For a [rolling resource regression][tests-rolling], pass `""` to `data.ResourceRegressionTest` to select `version/VERSION`. Reuse `complete(data)` or `basic(data)` if there is no complete configuration. Do not freeze a copy or drop new inputs to avoid a temporary skip. Use the corresponding data source runner and shared lookup configuration for a lookup comparison. Apply [TEST-WF-008] for sequential variants. This comparison is separate from the minimum scenarios in [TEST-WF-002].
- Rule: Verify the runner in the target revision. Current standard regression helpers accept one step repeated for the local build (without repeating `PreConfig`) or two explicit steps: released setup, then local verification. For multiple released resource setup steps, `ResourceRegressionAdditionalStepsTest` uses the local build only on the last step and runs in parallel. Do not assume a sequential equivalent exists.
- Rule: The local step replaces `ConfigPlanChecks` with a no-replacement check at `data.ResourceName`. After an ownership transfer, set that address to the final target and check the released transfer on its own step ([TEST-PATTERN-013]). A configuration-only rolling comparison is valid. It does not prove individual values, ordinary lifecycle coverage or migration behavior. Do not insert `ImportStep` in place of either phase or append it to the two-step runner. Check any additional claimed result explicitly on the relevant step.
- Rule: Only treat a release-side failure as a temporary compatibility skip when the unpinned runner recognizes a newly added resource, data source or property unavailable in that release. Check the actual diagnostic and local schema. A typo, removed property, unrelated failure or local-step error is not a valid reason to skip. A pinned test does not get this automatic skip. Do not add manual skips or report skipped coverage as passing.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Example - Resource - Regression` describes the shared configuration, empty version and skip boundary. The [version resolver][version-resolver], [runner implementations][version-runners] and [skip handler][skip-handler] establish the revision-specific details.

<!-- Contract Rule References -->

[TEST-PATTERN-013]: ./TEST-PATTERN-013.md#test-pattern-013
[TEST-WF-002]: ./TEST-WF-002.md#test-wf-002
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-rolling]: ../../companions/testing/testing-regression.md#tests-rolling

<!-- External Sources and Examples -->

[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[skip-handler]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L470
[version-resolver]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/data.go#L197
[version-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L172

<!-- TEST-PATTERN-018-EOF -->
