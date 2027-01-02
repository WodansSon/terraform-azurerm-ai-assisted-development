Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-003-EOF` as the final marker.

<a name="review-test-003"></a>

### REVIEW-TEST-003: Check acceptance-test configuration, helpers and embedded Terraform formatting
- Rule: Inspect embedded acceptance configurations in `internal/**/*_test.go`, including raw strings, under [TEST-PATTERN-010] even when `azproviderlint` is silent. Flag incorrect Terraform indentation, not tabs in ordinary Go code.
- Rule: Check changed fixtures and helpers under [TEST-EVID-001], [TEST-WF-001] and [TEST-PATTERN-007] through [TEST-PATTERN-009]. Account for the actual suite host, generated uses and justified exceptions. A preference alone is not a blocking requirement.

<!-- Contract Rule References -->

[TEST-EVID-001]: ../testing/TEST-EVID-001.md#test-evid-001
[TEST-PATTERN-007]: ../testing/TEST-PATTERN-007.md#test-pattern-007
[TEST-PATTERN-009]: ../testing/TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-010]: ../testing/TEST-PATTERN-010.md#test-pattern-010
[TEST-WF-001]: ../testing/TEST-WF-001.md#test-wf-001

<!-- REVIEW-TEST-003-EOF -->
