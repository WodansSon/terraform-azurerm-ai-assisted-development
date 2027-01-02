Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005A-EOF` as the final marker.

<a name="review-scope-005a"></a>

### REVIEW-SCOPE-005A: New resources must include required companion artifacts
- Rule: When the review scope adds a brand-new resource under `internal/**/*.go`, review whether the required companion artifacts are present or explicitly justified.
- Rule: For new managed resources ([IMPL-WF-002]) and List retrofits ([IMPL-WF-002A]), check Resource Identity under [IMPL-WF-002D] independently of listing. Require a verified limitation and PR explanation for unsupported identity. Do not use a List exception to excuse missing identity or demand unrelated legacy retrofits.
- Rule: For a supplied List, check query coverage under [TEST-WF-003] and the corresponding page under `website/docs/list-resources/`. For a missing List, classify the omission and its dependent companions together under [REVIEW-SCOPE-005C].

<!-- Contract Rule References -->

[IMPL-WF-002]: ../implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-002D]: ../implementation/IMPL-WF-002D.md#impl-wf-002d
[REVIEW-SCOPE-005C]: ./REVIEW-SCOPE-005C.md#review-scope-005c
[TEST-WF-003]: ../testing/TEST-WF-003.md#test-wf-003

<!-- REVIEW-SCOPE-005A-EOF -->
