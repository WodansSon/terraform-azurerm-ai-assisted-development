Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-006-EOF` as the final marker.

<a name="review-mod-006"></a>

### REVIEW-MOD-006: Moderator routing must stay explicit
- Rule: Only an entry-point skill that explicitly routes the moderator pass may claim that [`review-moderator`](../../skills/review-moderator/SKILL.md) ran.
- Rule: Review entry-point skills that route moderator must do so after earlier finding-generation and commentary passes and before final output is frozen.

<!-- REVIEW-MOD-006-EOF -->
