Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-004A-EOF` as the final marker.

<a name="review-mod-004a"></a>

### REVIEW-MOD-004A: Critical versus high severity is determined by present destructive or catastrophic harm
- Rule: Use `critical` severity only when current-run evidence proves a present destructive, catastrophic, or severe trust-boundary failure, not merely a blocking correctness defect.
- Rule: `critical` severity is appropriate when the current run proves one or more of the following on a valid workflow path: irreversible delete or destroy behavior against the wrong remote object, concrete mutate-or-destroy behavior across a variant or ownership boundary, severe security-boundary failure with meaningful exposure, or another clearly catastrophic state-corruption path.
- Rule: Use `high` severity for proven blocking correctness defects that must be fixed before merge but do not meet that catastrophic or destructive bar.
- Rule: A concrete foreign-variant admission path without a separately proven foreign-variant mutate-or-destroy path is normally `high`, even though it remains a blocking `issue`.
- Rule: A concrete foreign-variant mutate-or-destroy path must be `critical` because the current run already proves destructive behavior across the ownership boundary.
- Rule: That destructive-path proof may be assembled across separate surviving findings when the current run proves late foreign-variant admission on the same generic identifier or lookup path and also proves an unconditional foreign-variant delete or mutate window on that path; the lifecycle-window finding must still normalize to `critical` even if its own prose states the destructive consequence conditionally.
- Rule: Blocking optional-state-drift and import round-trip defects are normally `high` unless the current run also proves catastrophic corruption or destructive side effects.

<!-- REVIEW-MOD-004A-EOF -->
