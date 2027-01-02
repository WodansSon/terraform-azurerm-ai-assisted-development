Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-HANDOFF-ROLES-EOF` as the final marker.

<a name="review-handoff-003"></a>

### REVIEW-HANDOFF-003: Routed passes may add or refine records, but must preserve shape
- Rule: The primary review pass, architect pass, and skeptic pass may add records or enrich existing records with evidence and reasoning, and later routed passes may annotate or normalize those records, but all passes must preserve the shared field set.
- Rule: Routed passes must not replace a structured intermediate record with an unlabeled prose note that loses `scope`, `evidence`, `classification`, or `visible`.
- Rule: When multiple passes touch the same concern, enrich one record rather than cloning duplicate records.
- Rule: When a record carries originating mandatory `issueClasses` lineage, routed passes must preserve that lineage unless a later moderator-owned genuine duplicate merge consolidates it under one survivor.

<a name="review-handoff-005"></a>

### REVIEW-HANDOFF-005: Roles communicate through schema updates, not free-form debate
- Rule: Routed roles communicate by adding evidence, reasoning, `roles`, `ruleReferences`, or `roleNotes` to the shared schema record, not by inventing a separate unstructured dialogue channel.
- Rule: If a role challenges an earlier finding, that challenge must be recorded inside the shared schema record rather than as disconnected prose.

<!-- REVIEW-HANDOFF-ROLES-EOF -->
