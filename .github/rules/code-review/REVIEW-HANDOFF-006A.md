Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-HANDOFF-006A-EOF` as the final marker.

<a name="review-handoff-006a"></a>

### REVIEW-HANDOFF-006A: Mandatory issue-class concerns emit records immediately
- Rule: When a mandatory issue-class check yields an evidence-backed concern, the primary review pass must emit the corresponding schema-conformant [REVIEW-HANDOFF-*][review-handoff-rules] record immediately rather than deferring serialization to a later bulk step.
- Rule: The primary review pass must update the applicable row-level and matrix-level linkage state for that emitted record before moving to the next mandatory issue-class check or control window.
- Rule: A mandatory issue-class concern must not exist only in reviewer memory or transient prose notes while the workflow continues auditing other checks.
- Rule: When a record is emitted for a mandatory issue-class concern, preserve the originating `issueClasses` value on that record so later workflow stages can validate concern-family survival mechanically.

<!-- Cross-Document Section Anchors -->

[review-handoff-rules]: ../../contracts/code-review.md#review-handoff-rules

<!-- REVIEW-HANDOFF-006A-EOF -->
