Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-HANDOFF-002-EOF` as the final marker.

<a name="review-handoff-002"></a>

### REVIEW-HANDOFF-002: Classification and visibility are workflow-owned fields
- Rule: The reviewer, architect and skeptic may emit `issue`, `concern` or `observation` records. Include the investigation at first emission for `concern` under [REVIEW-CLASS-002C]. Lowercase “concern” in general coverage instructions means a potential finding, not a predetermined classification.
- Rule: The advocate pass consumes the full finding set and communicates through `roleNotes`; it must not delete findings or replace them with a candidate-only state machine.
- Rule: The moderator pass consumes the full finding set, may merge genuine duplicates, and owns the final `classification` and `visible` values on surviving records.
- Rule: Derive `OBSERVATIONS`, `CONCERNS` and `ISSUES` mechanically from moderated records where `visible=true`, grouped by their moderated `classification` values.

<!-- Contract Rule References -->

[REVIEW-CLASS-002C]: ./REVIEW-CLASS-GENERAL.md#review-class-002c

<!-- REVIEW-HANDOFF-002-EOF -->
