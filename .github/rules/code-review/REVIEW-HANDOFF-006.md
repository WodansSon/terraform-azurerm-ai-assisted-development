Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-HANDOFF-006-EOF` as the final marker.

<a name="review-handoff-006"></a>

### REVIEW-HANDOFF-006: Reviewer-to-handoff serialization is mandatory before routed roles
- Rule: If the primary review pass discovers an evidence-backed concern, that concern must exist as a schema-conformant [REVIEW-HANDOFF-*][review-handoff-rules] record before [`review-architect`](../../skills/review-architect/SKILL.md), [`review-skeptic`](../../skills/review-skeptic/SKILL.md), [`review-advocate`](../../skills/review-advocate/SKILL.md), or [`review-moderator`](../../skills/review-moderator/SKILL.md) begin.
- Rule: The workflow must fail closed if the reviewer analysis says a concern exists but no corresponding structured handoff record was emitted for it.
- Rule: Routed roles and the presentation layer are not responsible for recovering findings that the reviewer failed to serialize into the handoff record set.

<!-- Cross-Document Section Anchors -->

[review-handoff-rules]: ../../contracts/code-review.md#review-handoff-rules

<!-- REVIEW-HANDOFF-006-EOF -->
