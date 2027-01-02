Part of the [owning contract](../../contracts/review-skeptic.md). Read this rule to EOF and verify `REVIEW-SKEP-002-EOF` as the final marker.

<a name="review-skep-002"></a>

### REVIEW-SKEP-002: Skeptic proposes findings only from evidence
- Rule: Every skeptic-proposed issue must cite concrete evidence such as a `file:line` reference, a quoted line of code, tool output, or a cross-referenced pattern elsewhere in the codebase.
- Rule: Use [REVIEW-HANDOFF-002] with `visible=true` unless later merged as a duplicate. Omit speculation under [REVIEW-EVID-001].
- Rule: Mark derived assumptions explicitly rather than stating inference as fact.

<!-- Contract Rule References -->

[REVIEW-EVID-001]: ../code-review/REVIEW-EVID-001.md#review-evid-001
[REVIEW-HANDOFF-002]: ../code-review/REVIEW-HANDOFF-002.md#review-handoff-002

<!-- REVIEW-SKEP-002-EOF -->
