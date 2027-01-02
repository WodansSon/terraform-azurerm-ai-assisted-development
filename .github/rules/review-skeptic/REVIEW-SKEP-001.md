Part of the [owning contract](../../contracts/review-skeptic.md). Read this rule to EOF and verify `REVIEW-SKEP-001-EOF` as the final marker.

<a name="review-skep-001"></a>

### REVIEW-SKEP-001: Skeptic pass augments, never replaces, the primary audit
- Rule: The skeptic pass adds new findings to the primary review pass; it does not restate, replace, or re-run the primary audit.
- Rule: The skeptic pass is governed workflow machinery, not an independent review stage with its own frozen output behavior.
- Rule: The skeptic pass runs before the review output is frozen, never after.
- Rule: If the change-set is empty or out of scope under the shared contract, the skeptic pass does not run and changes nothing.

<!-- REVIEW-SKEP-001-EOF -->
