Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-004-EOF` as the final marker.

<a name="review-mod-004"></a>

### REVIEW-MOD-004: Severity and wording normalization are evidence-bound
- Rule: The moderator may normalize severity or wording only when the evidence supports the change.
- Rule: For each surviving documentation Issue, normalize `severity` against the recorded reader impact under [DOCS-PRIORITY-001] in the shared documentation contract already verified under [REVIEW-SCOPE-004A]. Preserve the proof threshold in [REVIEW-MOD-004A]. A mandatory correction alone does not establish a blocking correctness defect.
- Rule: When two plausible phrasings exist, prefer the narrower defensible claim over the broader speculative claim.
- Rule: A normalized record still resolves to exactly one final classification.

<!-- Contract Rule References -->

[DOCS-PRIORITY-001]: ../documentation/DOCS-PRIORITY-001.md#docs-priority-001
[REVIEW-MOD-004A]: ./REVIEW-MOD-004A.md#review-mod-004a
[REVIEW-SCOPE-004A]: ../code-review/REVIEW-SCOPE-004A.md#review-scope-004a

<!-- REVIEW-MOD-004-EOF -->
