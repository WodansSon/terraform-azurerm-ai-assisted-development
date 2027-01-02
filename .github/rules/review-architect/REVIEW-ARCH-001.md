Part of the [owning contract](../../contracts/review-architect.md). Read this rule to EOF and verify `REVIEW-ARCH-001-EOF` as the final marker.

<a name="review-arch-001"></a>

### REVIEW-ARCH-001: Architect evaluates direction, not line-level defects
- Rule: The architect pass evaluates structural fit, design direction, and maintainability across the change-set, not line-level correctness defects already owned by earlier audit passes.
- Rule: The architect pass is governed workflow machinery, not an independent review stage with its own frozen output behavior.
- Rule: The architect pass runs before the review output is frozen, never after.
- Rule: If the change-set is empty or out of scope under the shared contract, the architect pass does not run and changes nothing.

<!-- REVIEW-ARCH-001-EOF -->
