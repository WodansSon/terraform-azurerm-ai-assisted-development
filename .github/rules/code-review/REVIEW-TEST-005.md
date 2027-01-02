Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-005-EOF` as the final marker.

<a name="review-test-005"></a>

### REVIEW-TEST-005: Check acceptance-test prerequisites and cleanup
- Rule: Apply [TEST-PATTERN-012] to setup callbacks that start and poll Azure operations, including helper-only changes.
- Rule: For new or changed acceptance tests and setup helpers, trace the external inputs each case consumes under [TEST-WF-002A] and [TEST-RUN-001]. Check the receiver and its callers before dependent setup. Flag missing or late checks, checks against the wrong input, or skips that exclude independent cases. Inspect the code without reading environment values or running tests.
- Rule: Apply the receiver pattern to new prerequisite checks, including newly duplicated inline checks. Do not request an unrelated rewrite of equivalent existing checks. Flag duplicated global checks, unsupported credential restrictions or skips that mask global requirements or operational failures.
- Rule: For changed acceptance tests or their setup or teardown helpers, apply [TEST-PATTERN-016] to the runner, tracked prerequisites and objects created by callbacks. Trace any explicit destroy, verification opt-out or feature override to its purpose and the actual Delete behavior. Inspect failure paths without running the tests ([REVIEW-TEST-000]).
- Rule: For verified routine teardown or a justified exception, acknowledge the mechanism briefly in `STANDARDS CHECK`, once per applicable pattern. Do not claim a successful run. Missing manual cleanup for a framework-managed object is not a finding.
- Rule: Report a Concern under [REVIEW-CLASS-002C] when a concrete cleanup risk is unresolved, such as an untracked child whose cascade deletion is unclear or an unexplained verification skip that could mask a surviving object. Identify the object, the uncertain behavior and what would resolve it. Do not infer a leak from the skip, a warning or an omitted feature alone.
- Rule: Report an `ISSUE` only when evidence establishes a concrete cleanup defect, such as a test-created object that survives every applicable teardown path. Cite the failing path and a targeted correction. Do not repeat a finding in `STANDARDS CHECK` or downgrade a proven defect merely because the framework attempts destruction.

<!-- Contract Rule References -->

[REVIEW-CLASS-002C]: ./REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-TEST-000]: ./REVIEW-TEST-000.md#review-test-000
[TEST-PATTERN-012]: ../testing/TEST-PATTERN-012.md#test-pattern-012
[TEST-PATTERN-016]: ../testing/TEST-PATTERN-016.md#test-pattern-016
[TEST-RUN-001]: ../testing/TEST-RUN-001.md#test-run-001
[TEST-WF-002A]: ../testing/TEST-WF-002A.md#test-wf-002a

<!-- REVIEW-TEST-005-EOF -->
