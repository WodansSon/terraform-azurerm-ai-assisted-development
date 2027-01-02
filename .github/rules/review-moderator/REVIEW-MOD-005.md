Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-005-EOF` as the final marker.

<a name="review-mod-005"></a>

### REVIEW-MOD-005: Final synthesis stays inside the downstream output contract
- Rule: Reconcile the supplied `changelogReport` with surviving `changelog-entry` findings under [REVIEW-SCOPE-007] before freeze. Use the existing evidence, including later role notes. Preserve verified results and limitations even for an empty finding set. The report is not a finding.
- Rule: The moderator may decide the final merged-and-normalized moderated finding set from the workflow records it received, but it must not render or restructure the final reader-visible review body.
- Rule: The moderator must not add a new reader-visible section that the entry-point skill or downstream presentation renderer did not authorize.
- Rule: Scope resolution, stage ordering, and final section names remain outside moderator authority even when moderation is enabled.
- Rule: When the moderator receives an explicit empty record set, it must finalize that run as a deterministic empty moderated result rather than treating the absence of findings as a skipped moderation stage.

<!-- Contract Rule References -->

[REVIEW-SCOPE-007]: ../code-review/REVIEW-SCOPE-007.md#review-scope-007

<!-- REVIEW-MOD-005-EOF -->
