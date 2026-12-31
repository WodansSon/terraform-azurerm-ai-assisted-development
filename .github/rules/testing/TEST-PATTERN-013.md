Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-013-EOF` as the final marker.

<a name="test-pattern-013"></a>

### TEST-PATTERN-013: Cover each state migration path with a regression test
- Rule: Trace each supported path through the registered upgrader and the old state it consumes. Use a separate [pinned migration test][tests-migrations] for each distinct path, including fallbacks. Pin the last functional provider release that can produce that path's input, not the schema number or a rolling version. Verify the release and old behavior; if unknown, state what needs confirmation rather than inventing a pin.
- Rule: Follow the checkout's layout and migration naming convention. Include the schema transition and previous provider version without dots in the test name. Explain in a comment what path the test covers and why that version was selected. Distinguish paths sharing a pin. Apply [TEST-WF-008] to constrained tests.
- Rule: Under [TEST-PATTERN-018], supply setup valid for the pin and check the distinguishing old state. Use a dedicated setup builder if the shared configuration no longer works on that release. Verify the same object's expected migrated state and Azure existence with the local build, without replacement. A rolling comparison, a fresh create or a manual check cannot substitute for this test.
- Rule: For an [import-only historical path][tests-migrations], verify the released import persists the distinguishing state that reaches the upgrader. An ordinary `ImportStep` checks a separate state by default. Follow the final address through the runner's replacement guard and local assertions. Do not credit a result that only Read or another write produced.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-state-migrations.md`][guide-state-migrations] under `Testing` shows naming, rationale, setup and result checks. The [split-package tests][migration-tests] use different releases and configurations for distinct paths through the same schema transition.
  - The persistence check is a toolkit safeguard. Compare [import working directories][import-state-directory] with the [released setup and local guard][migration-runner]. The guard checks only `data.ResourceName`.

<!-- Contract Rule References -->

[TEST-PATTERN-018]: ./TEST-PATTERN-018.md#test-pattern-018
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-migrations]: ../../companions/testing/testing-regression.md#tests-migrations

<!-- External Sources and Examples -->

[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[import-state-directory]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L154-L184
[migration-runner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/testcase.go#L358-L395
[migration-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_queue/resource_v1_to_v2_test.go#L14

<!-- TEST-PATTERN-013-EOF -->
