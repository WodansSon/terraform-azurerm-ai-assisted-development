Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-TEST-002-EOF` as the final marker.

<a name="impl-test-002"></a>

### IMPL-TEST-002: Select checks for the behavior being changed
- Rule: For managed resources apply [TEST-PATTERN-001] and [TEST-PATTERN-002] in the [testing contract](../../contracts/testing.md) to distinguish Azure existence, import verification and expected-value assertions.
- Rule: For a new data source or materially changed lookup, trace the affected result or diagnostic to [acceptance coverage][tests-lookup] under [TEST-PATTERN-015]. Route uncovered behavior to [`acceptance-testing`](../../skills/acceptance-testing/SKILL.md) under [IMPL-TEST-001].

<!-- Contract Rule References -->

[IMPL-TEST-001]: ./IMPL-TEST-001.md#impl-test-001
[TEST-PATTERN-001]: ../testing/TEST-PATTERN-001.md#test-pattern-001
[TEST-PATTERN-002]: ../testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-015]: ../testing/TEST-PATTERN-015.md#test-pattern-015

<!-- Cross-Document Section Anchors -->

[tests-lookup]: ../../companions/testing/testing-lookup.md#tests-lookup

<!-- IMPL-TEST-002-EOF -->
