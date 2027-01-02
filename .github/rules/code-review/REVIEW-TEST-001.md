Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-001-EOF` as the final marker.

<a name="review-test-001"></a>

### REVIEW-TEST-001: Check assertions against the tested surface and step
- Rule: Identify generated identity tests under [REVIEW-SCOPE-005G] and release comparisons or migration tests under [REVIEW-TEST-009] before applying ordinary lifecycle or lookup check requirements.
- Rule: Trace the test address, helpers and steps. For managed resources, apply [TEST-PATTERN-002] and flag unjustified omissions of existence or import verification. Check what import actually compares before crediting coverage or calling a focused value or reset assertion redundant.
- Rule: For an association, trace the Azure lookup behind the assertion under [TEST-PATTERN-002]. Identify the untested link if the check would pass with only the endpoints present or a stale parent state value. Do not request a parent schema field or infer a provider defect, an import exemption or a missing association Update from a parent-only change.
- Rule: For a claimed independent detach or configuration reset under [TEST-PATTERN-002], trace the initial condition and removal step before teardown or reapplication. Identify which outcome the test or runner fails to prove: removal from state, Azure detachment or the intended default or inheritance, or preservation of the same parent, underlying object and unrelated settings or memberships where applicable. Report a demonstrated test gap once, not as a presumed Delete defect. Do not require an extra scenario solely because of the resource type.
- Rule: For a claimed in-place Update, trace the effective change and surviving plan checks under [TEST-PATTERN-002]. Identify what actually changed when the intended transition is suppressed or only setup changes. Do not credit an overwritten action check, but do not reject a demonstrated ordinary update for lacking a positive action assertion. Distinguish an uncovered field from a missing Update scenario under [REVIEW-TEST-002A]. Report the same gap once, not as an inferred implementation defect.
- Rule: For a claimed standalone refresh result, trace the runner under [TEST-PATTERN-002] from the apply assertions through refresh to the state used for import comparison. Flag a demonstrated gap when the test would pass with the wrong refreshed value. Identify the unchecked outcome, not a presumed Read defect. Credit equivalent assertions on refreshed state. Neither an import exclusion nor the absence of a `RefreshState` step alone is a finding.
- Rule: For a claimed reset under [TEST-PATTERN-002], compare the generated configurations. Check whether removing the argument alone exercises the intended behavior or another change hides a missing transition. Do not infer a reset requirement from `Optional` + `Computed` alone.
- Rule: For a new or materially changed promised in-place `Optional` + `Computed` reset, inspect the reviewed suite under [TEST-PATTERN-002] even without a test diff. Check the exact value assertions and isolated removal. Report proven missing or ineffective coverage as an Issue on the triggering change, separately from any proven implementation defect. Credit equivalent steps without requiring a specific name or duplicate test.
- Rule: For a claimed replacement, compare the configurations and trace the effective plan checks through the runner under [TEST-PATTERN-002]. Flag a check the runner overwrites, a check on the wrong address or phase, or a test that would also pass on an in-place update. Do not require replacement coverage merely because a field is `ForceNew`.
- Rule: For a new data source, verify the minimum lookup under [TEST-WF-002] independently of setup under [TEST-PATTERN-009]. An optional filter alone cannot cover the unfiltered lookup. For maintenance check only affected scenarios. Apply [IMPL-TEST-002] and [TEST-PATTERN-015] to registered steps, including shared suites. Trace the actual address and expected result or diagnostic. Report proven missing or ineffective coverage as a blocking Issue on the triggering change. Cite the uncovered outcome or a wrong result the checks would accept. Credit equivalent coverage. Do not infer a Read defect, require managed lifecycle checks or flag unrelated historical gaps.

<!-- Contract Rule References -->

[IMPL-TEST-002]: ../implementation/IMPL-TEST-002.md#impl-test-002
[REVIEW-SCOPE-005G]: ./REVIEW-SCOPE-005G.md#review-scope-005g
[REVIEW-TEST-002A]: ./REVIEW-TEST-002A.md#review-test-002a
[REVIEW-TEST-009]: ./REVIEW-TEST-009.md#review-test-009
[TEST-PATTERN-002]: ../testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-009]: ../testing/TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-015]: ../testing/TEST-PATTERN-015.md#test-pattern-015
[TEST-WF-002]: ../testing/TEST-WF-002.md#test-wf-002

<!-- REVIEW-TEST-001-EOF -->
