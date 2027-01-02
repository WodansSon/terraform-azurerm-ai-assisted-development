Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-CLASS-002B-EOF` as the final marker.

<a name="review-class-002b"></a>

### REVIEW-CLASS-002B: Distinguish update policy violations from residual-state risks
- Rule: A proven violation under [REVIEW-SCOPE-005I] or a concrete update defect is an `ISSUE` under [REVIEW-CLASS-001A]. Do not require observed data loss to report a mandatory policy violation.
- Rule: A specific request-shape or residual-state risk meeting [REVIEW-CLASS-002C] is a Concern when neither a violation nor a defect is proven. An SDK exposing both PUT and PATCH is not itself a finding.
- Rule: Do not drop that concern merely because stronger ownership, lifecycle, or import-drift issues already exist in the same review.

<!-- Contract Rule References -->

[REVIEW-CLASS-001A]: ./REVIEW-CLASS-GENERAL.md#review-class-001a
[REVIEW-CLASS-002C]: ./REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-SCOPE-005I]: ./REVIEW-SCOPE-005I.md#review-scope-005i

<!-- REVIEW-CLASS-002B-EOF -->
