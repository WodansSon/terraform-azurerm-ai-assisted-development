Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-002A-EOF` as the final marker.

<a name="review-test-002a"></a>

### REVIEW-TEST-002A: Verify managed-resource scenarios against their configurations
- Rule: For a new managed resource or materially new managed mode, apply [TEST-WF-002] to each scenario even without a test diff. Trace registered cases, including shared suites, through builders and actual lifecycle steps. For maintenance, assess only the affected behavior and tests under [TEST-WF-001].
- Rule: Check `basic` against [TEST-PATTERN-001]. Before flagging an optional input, verify the minimum is valid without it or the optional feature that requires it. Under [TEST-PATTERN-003], identify which compatible inputs reach Create rather than only Update. Do not require a particular test name or an invalid combination.
- Rule: Credit any demonstrated in-place transition under [REVIEW-TEST-001] toward the minimum `update` scenario. If none remains after checking equivalent coverage, apply the same missing-scenario classification as for the other minimum scenarios.
- Rule: Keep a proven missing applicable minimum scenario visible at least as an `OBSERVATION` for a new resource or materially new mode. Identify the uncovered behavior, including any broader Create missing despite narrower tests. Evaluate implementation defects independently; missing code cannot justify an omission. Do not duplicate a finding for the same gap.
- Rule: Credit equivalent coverage and respect concrete explanations of inapplicability or genuine impracticality. If applicability remains undetermined, disclose the missing fact under [REVIEW-EVID-001] without raising a finding on uncertainty alone. Check optional prerequisites separately under [REVIEW-TEST-005].

<!-- Contract Rule References -->

[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[REVIEW-TEST-001]: ./REVIEW-TEST-001.md#review-test-001
[REVIEW-TEST-005]: ./REVIEW-TEST-005.md#review-test-005
[TEST-PATTERN-001]: ../testing/TEST-PATTERN-001.md#test-pattern-001
[TEST-PATTERN-003]: ../testing/TEST-PATTERN-003.md#test-pattern-003
[TEST-WF-001]: ../testing/TEST-WF-001.md#test-wf-001
[TEST-WF-002]: ../testing/TEST-WF-002.md#test-wf-002

<!-- REVIEW-TEST-002A-EOF -->
