Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-NOTE-005-EOF` as the final marker.

<a name="docs-note-005"></a>

### DOCS-NOTE-005: Conditional requirements must use `~> **Note:**`
- Example: [Notes][docs-notes]
- **Rule**: Under [DOCS-NOTE-001], use a warning when a condition changes what the reader must supply, avoid, or do for an operation to succeed. Identify the condition, the required action, and the error it prevents. This need not involve two fields.
- **Rule**: A branch in provider validation is not itself a conditional requirement. Keep explanations of normalization, best-effort checks, and fallback behavior informational unless the note also establishes a user obligation or higher-impact consequence. A validator's ability to reject invalid input alone does not justify a warning.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [reference documentation standards][reference-documentation-standards] illustrate an argument becoming required under `Warning Note`. No equivalent marker requirement was found for a validator fallback.

<!-- Contract Rule References -->

[DOCS-NOTE-001]: ./DOCS-NOTE-001.md#docs-note-001

<!-- Cross-Document Section Anchors -->

[docs-notes]: ../../companions/documentation/shared/notes.md#docs-notes

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-NOTE-005-EOF -->
