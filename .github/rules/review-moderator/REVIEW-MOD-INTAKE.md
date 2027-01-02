Part of the [owning contract](../../contracts/review-moderator.md). Read this rule file to EOF and verify `REVIEW-MOD-INTAKE-EOF` as the final marker.

<a name="review-mod-001"></a>

### REVIEW-MOD-001: Moderator synthesizes existing workflow findings, not a new independent review
- Rule: The moderator consumes schema-conformant workflow records from earlier passes; it does not replace them with a new independent audit.
- Rule: The moderator must not invent new evidence-free issues that were never surfaced into the workflow candidate set.
- Rule: The moderator may request that a weaker claim be narrowed, merged, or phrased more precisely based on stronger evidence already in the workflow.
- Rule: The moderator must also support the explicit empty-record-set case and freeze that case as a deterministic zero-findings outcome rather than leaving the workflow without a final moderation owner.

<a name="review-mod-002"></a>

### REVIEW-MOD-002: Moderator consumes the shared handoff schema
- Rule: Every finding the moderator reads or emits in workflow scope must conform to `.github/instructions/review-workflow-handoff.schema.json`.
- Rule: The moderator may enrich `roles`, `ruleReferences`, `roleNotes`, and `presentation`, but it must preserve the record identity and the shared core fields.
- Rule: The moderator must not replace a structured record with prose that loses `id`, `scope`, `evidence`, `reasoning`, `confidence`, `classification`, or `visible`.
- Rule: An entry-point skill may invoke moderator with an explicit empty record set for the current run; that empty set is a valid schema-conformant moderation input and must be treated as a real finalization state, not as an implicit skip.

<!-- REVIEW-MOD-INTAKE-EOF -->
