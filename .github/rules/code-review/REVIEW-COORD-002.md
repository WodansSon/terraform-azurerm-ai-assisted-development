Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-COORD-002-EOF` as the final marker.

<a name="review-coord-002"></a>

### REVIEW-COORD-002: Changed implementation files use a fixed review order
- Rule: For changed implementation files under `internal/**/*.go`, the workflow must sort the applicable implementation files lexically before choosing a first review anchor.
- Rule: Inspect the operations for the actual surface first. For managed resources and data sources use `Importer`, `Create`, `Read`, `Update`, `Delete`, `CustomizeDiff` in that order where present. For a List, ephemeral resource, Action or provider function use its own `list`, `open`, `invoke` or `run` window respectively, not managed CRUD. Include configuration and any associated lifecycle hooks in that window. Then inspect explicit validation, mode and ownership helpers, registration, tests, docs and associations in order where applicable.
- Rule: If a given window does not exist for that surface, record it as not applicable and continue with the next required window rather than changing the order.
- Rule: Freeform surrounding reads may happen only after the required control-window reads for the current matrix row are complete.

<!-- REVIEW-COORD-002-EOF -->
