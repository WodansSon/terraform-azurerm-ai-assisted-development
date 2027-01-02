Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-004B-EOF` as the final marker.

<a name="review-scope-004b"></a>

### REVIEW-SCOPE-004B: Verify migration documentation even without a docs diff
- Rule: Screen changed public resource and data source behavior and affected reference content for deprecations or major-version transitions, including indirect changes through helpers, validation, defaults, and registration. For a possible transition or a changed upgrade guide entry, load the documentation guidance under [REVIEW-SCOPE-004A] before completing coverage. If discovered later, return to the scoped guidance and coverage gates. With no affected transition or entry, record why and skip the migration audit.
- Rule: Apply [DOCS-DEPR-003] to each change. Compare the affected current page under [DOCS-DEPR-001] and [DOCS-DEPR-002] and the target guide under [DOCS-DEPR-004] independently, including when either is unchanged. For a guide-only diff, verify affected entries, including deletions, against the relevant release. Do not audit unrelated objects or judge older guides against current schemas.
- Rule: Use the PR or branch head for committed reviews, the working snapshot for unstaged reviews, or the index for staged fallback, including reviewed untracked files in local mode. Inspect the actual companion content. Neither absence from an incremental diff nor a changed guide filename proves whether the transition is documented. Supporting reads do not widen changed-file or lint scope.
- Rule: Report each proven omission, incorrect transition, or misplaced entry as an Issue anchored to the responsible changed path with the exact `DOCS-*` rule, affected object, and specific correction. Distinguish a confirmed missing file or entry from an unavailable snapshot, uncertain version, or incomplete evidence ([REVIEW-EVID-001]). Do not require a redundant edit to already correct documentation.

<!-- Contract Rule References -->

[DOCS-DEPR-001]: ../documentation/DOCS-DEPR.md#docs-depr-001
[DOCS-DEPR-002]: ../documentation/DOCS-DEPR.md#docs-depr-002
[DOCS-DEPR-003]: ../documentation/DOCS-DEPR.md#docs-depr-003
[DOCS-DEPR-004]: ../documentation/DOCS-DEPR.md#docs-depr-004
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[REVIEW-SCOPE-004A]: ./REVIEW-SCOPE-004A.md#review-scope-004a

<!-- REVIEW-SCOPE-004B-EOF -->
