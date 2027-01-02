Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-HANDOFF-SHAPE-EOF` as the final marker.

<a name="review-handoff-001"></a>

### REVIEW-HANDOFF-001: Intermediate findings use one shared semantic shape
- Rule: Before output is frozen, the review workflow must treat routed-role findings as internal intermediate records rather than free-form unlabeled prose.
- Rule: Each intermediate record must conform to `.github/instructions/review-workflow-handoff.schema.json`.
- Rule: Each intermediate record must be able to express `id`, `roles`, `title`, `scope`, `severity`, `evidence`, `reasoning`, `confidence`, `classification`, and `visible`.
- Rule: `ruleReferences` is optional, but should be populated when a contract rule, instruction, or contributor-guidance source is part of the evidence chain.

<a name="review-handoff-004"></a>

### REVIEW-HANDOFF-004: The handoff shape is semantic, not transport-specific
- Rule: The workflow may represent the intermediate record as structured markdown, table-like text, or JSON-like state, but the semantic fields and statuses must remain stable.
- Rule: The intermediate record is workflow-internal and must not force a new reader-visible section in the final review body.

<!-- REVIEW-HANDOFF-SHAPE-EOF -->
