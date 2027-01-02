Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-CLASS-006-EOF` as the final marker.

<a name="review-class-006"></a>

### REVIEW-CLASS-006: Final moderation owner integration boundary
- Rule: The final moderation owner is the [`review-moderator`](../../skills/review-moderator/SKILL.md) skill and its dedicated contract (`.github/contracts/review-moderator.md`).
- Rule: The advocate pass is the [`review-advocate`](../../skills/review-advocate/SKILL.md) skill and its dedicated contract (`.github/contracts/review-advocate.md`); it adds commentary to the full findings set but does not own final visibility or final classification.
- Rule: When a review entry-point skill runs the final moderation owner, the routed owner's rules govern how the full workflow findings set is merged, normalized, classified, retained, or omitted as duplicate for final visible output.
- Rule: The final moderation owner must not violate [REVIEW-CLASS-004]; every surviving concern still resolves to exactly one classification.
- Rule: This shared contract does not define the routed moderation owner's method or merge rules; review flows that do not run a final moderation owner are unaffected.

<!-- Contract Rule References -->

[REVIEW-CLASS-004]: ./REVIEW-CLASS-GENERAL.md#review-class-004

<!-- REVIEW-CLASS-006-EOF -->
