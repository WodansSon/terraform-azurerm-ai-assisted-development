Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-007-EOF` as the final marker.

<a name="review-test-007"></a>

### REVIEW-TEST-007: Verify write-only transitions against the generated configurations
- Rule: Apply [TEST-PATTERN-017] to new or changed write-only behavior and its tests. Inspect existing scenarios in the reviewed snapshot even without a test diff. Trace helpers, gates and plan checks under [REVIEW-TEST-001] and [REVIEW-TEST-006]. Do not credit a replacement, two independent creates or a version left unchanged as rotation.
- Rule: Report confirmed missing applicable coverage as an Issue under [REVIEW-CLASS-001A], naming the missing transitions and the responsible changed path. Credit equivalent coverage across the suite. Do not require a particular helper, test count or a switch to an unavailable source. Disclose unavailable evidence under [REVIEW-EVID-001].
- Rule: Under [TEST-PATTERN-002], a fresh import may lack a configuration-only trigger or a non-returned ordinary secret. A justified exclusion for that difference alone is not `optional-state-drift`. Check ignored prefixes, loss of the trigger on refresh and unintended disclosure independently.

<!-- Contract Rule References -->

[REVIEW-CLASS-001A]: ./REVIEW-CLASS-GENERAL.md#review-class-001a
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[REVIEW-TEST-001]: ./REVIEW-TEST-001.md#review-test-001
[REVIEW-TEST-006]: ./REVIEW-TEST-006.md#review-test-006
[TEST-PATTERN-002]: ../testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-017]: ../testing/TEST-PATTERN-017.md#test-pattern-017

<!-- REVIEW-TEST-007-EOF -->
