Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-NOTE-007-EOF` as the final marker.

<a name="docs-note-007"></a>

### DOCS-NOTE-007: Do not document breaking changes as notes
- Example: [Upgrades][docs-migrations]
- **Rule**: Do not preview a breaking change in a field note. Minor-version breaking changes belong at the top of the provider changelog. On file-based revisions, follow the [provider changelog contract](../../instructions/provider-changelog-compliance-contract.instructions.md); the provider catalog controls placement, not a manual edit to release history. Major-version changes follow [DOCS-DEPR-003]. A page-level warning under [DOCS-DEPR-002] is not a field note.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Notes` specifies placement. [`maintainer-merging.md`][maintainer-merging] specifies source-branch entries and the provider's `.changeloggy.hcl` orders release groups.

<!-- Contract Rule References -->

[DOCS-DEPR-002]: ./DOCS-DEPR.md#docs-depr-002
[DOCS-DEPR-003]: ./DOCS-DEPR.md#docs-depr-003

<!-- Cross-Document Section Anchors -->

[docs-migrations]: ../../companions/documentation/upgrades.md#docs-migrations

<!-- External Sources and Examples -->

[maintainer-merging]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/maintainer-merging.md
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-NOTE-007-EOF -->
