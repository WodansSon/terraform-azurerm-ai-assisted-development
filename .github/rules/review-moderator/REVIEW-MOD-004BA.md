Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-004BA-EOF` as the final marker.

<a name="review-mod-004ba"></a>

### REVIEW-MOD-004BA: Surviving findings map mechanically by classification and visibility
- Rule: Set exactly one classification per survivor: `issue`, `concern` or `observation`. On reclassification, synchronize severity and presentation fields with the new classification. Keep one investigation on a merged Concern and preserve the evidence and lineage from the duplicate records.
- Rule: The moderator must keep a surviving record classified as an `issue` when current-run evidence proves a concrete foreign-variant admission path or a concrete foreign-variant destroy or mutate path on a variant-constrained managed surface.
- Rule: When current-run evidence proves a concrete foreign-variant destroy or mutate path on a variant-constrained managed surface, the moderator must normalize that surviving `issue` to `critical` severity.
- Rule: When current-run evidence proves late foreign-variant admission in one surviving finding and a later unconditional delete or mutate window in another surviving finding on the same generic identifier or lookup path, the moderator must treat that pair as sufficient proof for `critical` severity on the lifecycle-window finding.
- Rule: When current-run evidence proves a concrete foreign-variant admission path on a variant-constrained managed surface but does not separately prove destroy or mutate behavior, the moderator should normally keep that surviving `issue` at `high` severity.
- Rule: When multiple visible `issue` records survive moderation, the moderator must order them for final presentation by descending severity: `critical`, then `high`, then `medium`, then `low`.
- Rule: Within the same severity tier, the moderator should preserve the existing deterministic surviving-record order unless another explicit contract rule requires a different ordering.
- Rule: Apply [REVIEW-CLASS-002B] to surviving `patch-residual-state` records. Preserve proven defects and violations as Issues even without destructive harm; retain qualifying risks as Concerns.
- Rule: The moderator must not set `visible=false` on a surviving non-duplicate record merely because another surviving record is stronger, richer, or already carries structured presentation hints.
- Rule: Apart from genuine duplicates, withhold a record only when the evidence under [REVIEW-EVID-001] establishes that the entire finding concerns an upstream limitation despite correct use. Preserve the record, evidence, defense and coverage links. Record the reason in a moderator `adjudication` note, set `visible=false` and omit `mergedInto`. Uncertainty alone is not proof. If a narrower supported finding remains, keep it visible. An explicit empty input still produces no findings.

<!-- Contract Rule References -->

[REVIEW-CLASS-002B]: ../code-review/REVIEW-CLASS-002B.md#review-class-002b
[REVIEW-EVID-001]: ../code-review/REVIEW-EVID-001.md#review-evid-001

<!-- REVIEW-MOD-004BA-EOF -->
