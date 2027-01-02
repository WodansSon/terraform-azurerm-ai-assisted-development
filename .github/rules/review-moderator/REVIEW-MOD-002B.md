Part of the [owning contract](../../contracts/review-moderator.md). Read this rule to EOF and verify `REVIEW-MOD-002B-EOF` as the final marker.

<a name="review-mod-002b"></a>

### REVIEW-MOD-002B: Moderator owns final visibility
- Rule: The moderator owns whether a moderated record is visible in the final review by setting `visible=true` or `visible=false` on the shared handoff record.
- Rule: Final visible findings must carry `visible=true`.
- Rule: Records absorbed into a genuine duplicate merge must carry `visible=false` and `mergedInto=<surviving-record-id>`.
- Rule: Downstream entry-point skills and the presentation layer must not override moderator-owned `visible` decisions.

<!-- REVIEW-MOD-002B-EOF -->
