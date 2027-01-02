Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-COORD-003-EOF` as the final marker.

<a name="review-coord-003"></a>

### REVIEW-COORD-003: New resources require overlap and ownership scans
- Rule: When review scope adds a brand-new resource under `internal/**/*.go`, the workflow must inspect overlapping pre-existing sibling surfaces that can manage the same remote object even when those sibling surfaces are unchanged in the diff.
- Rule: The required overlap set includes, when applicable, the new resource itself, existing resources that can overlap ownership, existing data sources or list resources that expose the same remote object shape, route or association or referencing surfaces, and explicit mode or ownership validation helpers.
- Rule: Overlap surfaces for new resources must be materialized as explicit file-path rows in the structured coverage matrix, not merely as inferred categories.
- Rule: Overlap surfaces must be added to the deterministic coverage matrix and inspected with the same fixed control-window order when those windows exist.

<!-- REVIEW-COORD-003-EOF -->
