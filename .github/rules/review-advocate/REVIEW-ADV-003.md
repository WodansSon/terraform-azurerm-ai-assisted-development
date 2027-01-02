Part of the [owning contract](../../contracts/review-advocate.md). Read this rule to EOF and verify `REVIEW-ADV-003-EOF` as the final marker.

<a name="review-adv-003"></a>

### REVIEW-ADV-003: Defenses require evidence, not speculation
- Rule: A valid defense must cite concrete evidence such as a `file:line` reference, a quoted comment or doc, or a cross-referenced pattern elsewhere in the codebase.
- Rule: Challenge attribution under [REVIEW-EVID-001] when a finding depends on shared behavior. Show what the caller supplies and what the dependency does. Record the defense and any remaining contributor responsibility on the same record. Use of a standard helper alone is not a defense.
- Rule: Do not accept "this is probably intentional" as a defense without evidence.
- Rule: Mark derived assumptions explicitly rather than stating inference as fact.

<!-- Contract Rule References -->

[REVIEW-EVID-001]: ../code-review/REVIEW-EVID-001.md#review-evid-001

<!-- REVIEW-ADV-003-EOF -->
