Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-OUT-008-EOF` as the final marker.

<a name="review-out-008"></a>

### REVIEW-OUT-008: Overall assessment must align with the final issues state
- Rule: Only frozen visible `ISSUES` determine merge readiness. Do not carry forward stale defects or treat a Concern as a condition of approval.
- Rule: If the final `ISSUES` section contains exactly `- None`, the `OVERALL ASSESSMENT` section must not say `Not ready to merge`, must not describe unresolved defects, and must recommend merge-readiness consistent with the issue-free state.
- Rule: If the final `ISSUES` section contains one or more issues, the `OVERALL ASSESSMENT` section must not say the change is ready to merge and must summarize only the unresolved issues that still appear in the final `ISSUES` section.
- Rule: Do not mix a clean final issue state with contradictory verdict text such as `Not ready to merge` followed by prose that says local validation is clean and only rerun is needed.
- Rule: After moderation, count visible `concern` records once each, excluding absorbed duplicates and the empty sentinel. When positive, start `overallAssessment` with `Ready to merge — 1 concern identified.` or `Not ready to merge — 1 concern identified.` according to Issues alone. For multiple Concerns use `N concerns identified.` with the actual count. Separately ask the contributor to investigate and address or explain each Concern. With zero, omit the count and request.

<!-- REVIEW-OUT-008-EOF -->
