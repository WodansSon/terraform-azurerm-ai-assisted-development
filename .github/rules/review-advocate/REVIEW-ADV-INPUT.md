Part of the [owning contract](../../contracts/review-advocate.md). Read this rule file to EOF and verify `REVIEW-ADV-INPUT-EOF` as the final marker.

<a name="review-adv-001"></a>

### REVIEW-ADV-001: Advocate pass runs only after workflow findings exist
- Rule: The advocate pass runs on every normal successful routed review path after the earlier routed finding-generation passes and before output is frozen.
- Rule: Findings eligible for the advocate pass may originate in the primary review pass or in routed skeptic or architect passes that run before output is frozen.
- Rule: If the primary pass and any routed intermediate passes produced no findings, the advocate pass still runs against an explicit empty structured finding set and returns a deterministic no-op result.
- Rule: The advocate pass must not invent new findings merely because it was invoked with an empty set.
- Rule: The advocate pass runs before the review output is frozen, never after.
- Rule: The advocate consumes the structured workflow finding set defined by [REVIEW-HANDOFF-*][review-handoff-rules] and `.github/instructions/review-workflow-handoff.schema.json`; it must not bypass that shared handoff shape with ad hoc prose-only reasoning.

<a name="review-adv-002"></a>

### REVIEW-ADV-002: Advocate evaluates findings, not strengths
- Rule: The advocate evaluates existing findings only.
- Rule: The advocate must not directly re-classify, remove, or hide Strengths or positive observations.

<!-- Cross-Document Section Anchors -->

[review-handoff-rules]: ../../contracts/code-review.md#review-handoff-rules

<!-- REVIEW-ADV-INPUT-EOF -->
