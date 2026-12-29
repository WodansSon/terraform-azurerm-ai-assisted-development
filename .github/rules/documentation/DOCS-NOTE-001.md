Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-NOTE-001-EOF` as the final marker.

<a name="docs-note-001"></a>

### DOCS-NOTE-001: Note markers must match severity
- Example: [Notes][docs-notes]
- **Rule**: Respect rules that prescribe or prohibit a specific note. Otherwise classify the whole note by its most serious verified consequence. Apply the first matching condition:
  - `!> **Note:**` for potential data loss, destructive effects, or irreversible changes.
  - `~> **Note:**` for a requirement, conflict, or restriction the reader needs to know to avoid an error or blocked operation ([DOCS-NOTE-005]).
  - `-> **Note:**` for explanations, recommendations, or tips without either consequence.
- **Tie-break**: For operational advice about a possible pitfall without a proven failure or destructive effect, either informational or warning can be defensible. In that case, preserve the existing `->` or `~>` and use `->` for a new note. A preference alone is at most an Observation, never a failed check or a reason to patch.
- **Auditor behavior**: For a marker Issue, cite the note and show which verified consequence or explicit rule makes the existing marker wrong. Check accuracy and placement separately.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [reference documentation standards][reference-documentation-standards] distinguish useful information, error prevention, and irreversible harm under `Notes`. The order and tie-break are toolkit safeguards so writers and reviewers do not reverse each other's reasonable choices.

<!-- Contract Rule References -->

[DOCS-NOTE-005]: ./DOCS-NOTE-005.md#docs-note-005

<!-- Cross-Document Section Anchors -->

[docs-notes]: ../../companions/documentation/shared/notes.md#docs-notes

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-NOTE-001-EOF -->
