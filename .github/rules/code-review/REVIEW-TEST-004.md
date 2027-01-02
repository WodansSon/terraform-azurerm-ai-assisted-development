Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-004-EOF` as the final marker.

<a name="review-test-004"></a>

### REVIEW-TEST-004: Check unit-test purpose and validator coverage
- Rule: For changed validation, trace the constraint, implementation and existing coverage before requesting tests. Apply [IMPL-SCHEMA-005] and [TEST-PATTERN-005]. Flag unnecessary wrappers and missing coverage for genuinely complex provider logic, not the absence of a test for inline SDK composition or a simple local check. Check distinct plan behavior under [TEST-PATTERN-006] and function coverage under [TEST-WF-005].
- Rule: For each added unit test, inspect what its assertions exercise and apply [TEST-WF-006]. Flag a prohibited test for removal, not for a better comment. For a justified test, flag a missing explanation in the test file and preserve a substantive one under [IMPL-CODE-001]. Do not demand retroactive comments on untouched tests or choose findings by assertion library.
- Rule: Summarize applicable unit coverage in `STANDARDS CHECK` without implying execution. Keep findings in the existing moderated sections, not a separate test report.

<!-- Contract Rule References -->

[IMPL-CODE-001]: ../implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-SCHEMA-005]: ../implementation/IMPL-SCHEMA-005.md#impl-schema-005
[TEST-PATTERN-005]: ../testing/TEST-PATTERN-005.md#test-pattern-005
[TEST-PATTERN-006]: ../testing/TEST-PATTERN-006.md#test-pattern-006
[TEST-WF-005]: ../testing/TEST-WF-005.md#test-wf-005
[TEST-WF-006]: ../testing/TEST-WF-006.md#test-wf-006

<!-- REVIEW-TEST-004-EOF -->
