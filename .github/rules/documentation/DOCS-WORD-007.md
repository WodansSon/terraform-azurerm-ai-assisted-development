Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-WORD-007-EOF` as the final marker.

<a name="docs-word-007"></a>

### DOCS-WORD-007: Use Azure proper-name capitalization in field prose
- Example: [Formatting][docs-format]
- **Rule**: Capitalize `Resource Group` when naming the Azure object, including in resource and data source field descriptions. This does not apply to generic prose about grouping resources.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Reviewer suggestion in hashicorp/terraform-provider-azurerm PR `#31957`, discussion `r3116933429`
  - The [lookup template][docs-lookup-template] illustrates the distinction between an Azure object and a literal key.

<!-- Cross-Document Section Anchors -->

[docs-format]: ../../companions/documentation/shared/prose-format.md#docs-format
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template

<!-- DOCS-WORD-007-EOF -->
