Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-008-EOF` as the final marker.

<a name="test-wf-008"></a>

### TEST-WF-008: Preserve sequential execution across the intended suite
- Rule: Respect the developer's choice to serialize tests. Preserve existing or requested sequential execution without requiring a documented Azure limit. Leave unrelated tests on their existing schedules. A shared service name, a transient failure or a sibling's schedule alone does not establish contention or independence.
- Rule: Use one [sequential suite][tests-sequential] with `acceptance.RunTestsInSequence` under `TestAcc{{RESOURCE_NAME}}_sequential` for cases intended to run together in sequence. When a verified singleton, quota, shared parent or rate limit prevents concurrent execution, include all competing tests, including setup for lookups, queries and generated tests.
- Rule: In a per-resource layout, put the suite in the constrained resource's `resource_test.go`. When several resources compete, keep the affected tests together in the package that owns the bottleneck. Do not create independent sibling suites or substitute command-line parallelism limits. Separate jobs using the same quota still need coordination.
- Rule: Register each affected case once as an unexported `testAcc...` function or inline subtest. Do not rely on map order. Trace through helpers to a non-parallel runner: `ResourceSequentialTest`, `DataSourceTestInSequence`, `ResourceSequentialRegressionTest`, `DataSourceSequentialRegressionTest` or the appropriate non-parallel equivalent in the checkout. Do not reintroduce `t.Parallel` inside the suite. Preserve effective plan checks, setup, provider dependencies and teardown under [TEST-WF-007], [TEST-PATTERN-002] and [TEST-PATTERN-016].
- Rule: For generated Resource Identity coverage in a sequence, use `-test-sequential` and, for a child hosted in a parent resource package, `-parent-resource {{PARENT_RESOURCE_SLUG}}`. Verify the emitted package, helper and registration in the suite under [TEST-PATTERN-008]. Generation alone does not invoke an unexported test.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Sequential / Serialized Tests` and [`guide-resource-identity.md`][guide-resource-identity] under `Resource Identity Tests` describe suite ownership and generation. Compare the [shared suite][shared-suite] and [nested subtests][nested-subtests]. Preserving the developer's scheduling choice without demanding a rationale is a toolkit safeguard.

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-008]: ./TEST-PATTERN-008.md#test-pattern-008
[TEST-PATTERN-016]: ./TEST-PATTERN-016.md#test-pattern-016
[TEST-WF-007]: ./TEST-WF-007.md#test-wf-007

<!-- Cross-Document Section Anchors -->

[tests-sequential]: ../../companions/testing/testing-sequential.md#tests-sequential

<!-- External Sources and Examples -->

[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[nested-subtests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L578
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[shared-suite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/network_watcher/resource_test.go#L22

<!-- TEST-WF-008-EOF -->
