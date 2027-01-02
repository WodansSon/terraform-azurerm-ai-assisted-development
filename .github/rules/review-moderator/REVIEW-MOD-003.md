Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-003-EOF` as the final marker.

<a name="review-mod-003"></a>

### REVIEW-MOD-003: Duplicate concerns merge into one strongest record
- Rule: When multiple workflow records describe the same underlying concern, the moderator must merge them into one record rather than repeat them.
- Rule: The merged record should preserve the strongest evidence, the narrowest defensible claim, and the combined `roles` attribution.
- Rule: Duplicate merging must not inflate the visible finding count.
- Rule: Records are not duplicates merely because they touch the same file, resource, or pull request.
- Rule: Distinct issue-class concerns, distinct lifecycle-window concerns, and distinct docs-versus-implementation concerns must remain separate records when their evidence or reasoning establishes different defects or different non-blocking risks.
- Rule: For variant-constrained managed surfaces, a foreign-variant admission concern (`ownership-overlap`) and a later foreign-variant lifecycle inconsistency concern (`mode-gating-symmetry`) are not duplicates and must remain separate even when the same generic ID or lookup path is part of both evidence chains.
- Rule: A `patch-residual-state` concern such as a `PUT` versus `PATCH` mismatch is not a duplicate of ownership, lifecycle-symmetry, or optional-state-drift concerns merely because the same update path or metadata field helps prove more than one review concern.
- Rule: A missing `acceptance-test-matrix` concern is not a duplicate of metadata-drift, import-symmetry, or docs-example findings merely because the same acceptance-test file supplies part of the evidence.
- Rule: Records with different mandatory `issueClasses` lineage must remain separate unless they are genuinely duplicate descriptions of the same single concern and the surviving record preserves the union of their `issueClasses` values.
- Rule: When records are merged as genuine duplicates, the absorbed records must carry `mergedInto=<surviving-record-id>` so downstream payload assembly can prove that those records were merged rather than silently dropped.

<!-- REVIEW-MOD-003-EOF -->
