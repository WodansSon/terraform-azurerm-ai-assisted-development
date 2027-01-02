Part of the [owning contract](../../contracts/review-architect.md). Read this rule to EOF and verify `REVIEW-ARCH-005-EOF` as the final marker.

<a name="review-arch-005"></a>

### REVIEW-ARCH-005: Respect change-set scope boundaries
- Rule: The architect must not demand broad refactors that extend beyond the reviewed change-set.
- Rule: Larger structural direction that is out of scope for the current change is recorded as a follow-up Observation, not an Issue.
- Rule: The architect does not block a self-consistent, evidence-acceptable change merely because another architecture might be preferable, per [REVIEW-CLASS-002].

<!-- Contract Rule References -->

[REVIEW-CLASS-002]: ../code-review/REVIEW-CLASS-GENERAL.md#review-class-002

<!-- REVIEW-ARCH-005-EOF -->
