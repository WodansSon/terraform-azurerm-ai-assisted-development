Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005D-EOF` as the final marker.

<a name="review-scope-005d"></a>

### REVIEW-SCOPE-005D: Generic lifecycle/provider logging is reviewable when it adds no unique value
- Rule: Apply [IMPL-CODE-002] to added lifecycle logs. Report a proven duplicate as an Issue on the added line, identifying the existing diagnostic. Trace helper output before judging a [not-found diagnostic][errors-typed]; do not flag the sole useful removal message.

<!-- Contract Rule References -->

[IMPL-CODE-002]: ../implementation/IMPL-CODE-002.md#impl-code-002

<!-- Cross-Document Section Anchors -->

[errors-typed]: ../../companions/implementation/error-patterns.md#errors-typed

<!-- REVIEW-SCOPE-005D-EOF -->
