Part of the [owning contract](../../contracts/review-skeptic.md). Read this rule to EOF and verify `REVIEW-SKEP-003-EOF` as the final marker.

<a name="review-skep-003"></a>

### REVIEW-SKEP-003: Adversarial attack surface is explicit
- Rule: The skeptic must consider, at minimum, these attack classes against the change-set: correctness and logic errors, error handling and nil or zero-value handling, concurrency and ordering, input validation and trust boundaries, resource lifecycle and residual state, security exposure, and test-coverage gaps for behavior-changing branches.
- Rule: For provider Go changes under `internal/**`, apply the workspace-scoped guidance loaded per [REVIEW-SCOPE-005] rather than restating Azure semantics; treat PATCH residual state, "None"-style default handling, `CustomizeDiff` placement, and cross-implementation consistency as known attack vectors.
- Rule: The skeptic must not invent policy that no contributor document, instruction file, skill, or contract supports, per [REVIEW-EVID-003].

<!-- Contract Rule References -->

[REVIEW-EVID-003]: ../code-review/REVIEW-EVID-GIT.md#review-evid-003
[REVIEW-SCOPE-005]: ../code-review/REVIEW-SCOPE-005.md#review-scope-005

<!-- REVIEW-SKEP-003-EOF -->
