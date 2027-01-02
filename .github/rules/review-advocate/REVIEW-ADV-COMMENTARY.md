Part of the [owning contract](../../contracts/review-advocate.md). Read this rule file to EOF and verify `REVIEW-ADV-COMMENTARY-EOF` as the final marker.

<a name="review-adv-005"></a>

### REVIEW-ADV-005: Advocate records commentary, not outcomes
- Rule: The advocate preserves every finding record's shared fields and communicates through `roleNotes`, added evidence, or clarified reasoning.
- Rule: Recommend narrower severity, reclassification under [REVIEW-CLASS-*][review-class-rules] or a duplicate merge only through evidence-backed `roleNotes`. Challenge a Concern's failure mechanism and proposed investigation on that record. Do not change classification, visibility, investigation or merge lineage directly.
- Rule: The advocate does not merge, combine, or rewrite multiple records.

<a name="review-adv-006"></a>

### REVIEW-ADV-006: No finding may be silently dropped by the advocate pass
- Rule: The advocate must not delete, hide, or replace an existing finding with prose-only commentary.
- Rule: If the advocate believes a finding is a false positive or intentional design, that defense must remain visible to downstream moderation through `roleNotes` on the same record.

<!-- Cross-Document Section Anchors -->

[review-class-rules]: ../../contracts/code-review.md#review-class-rules

<!-- REVIEW-ADV-COMMENTARY-EOF -->
