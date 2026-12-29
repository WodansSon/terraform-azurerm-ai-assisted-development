Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-WORD-005-EOF` as the final marker.

<a name="docs-word-005"></a>

### DOCS-WORD-005: Oxford comma for lists
- Example: [Formatting][docs-format]
- **Rule**: In reference documentation prose, including enum lists, put a comma before the final `and` or `or` in a series of three or more items. Do not insert a serial comma for two items or apply this prose rule to code syntax.
- **Auditor behavior**: Report a missing Oxford comma as an Issue under [DOCS-EVID-001]. Identify where to insert it without changing the list's values or meaning.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` shows the serial comma in the required three-value wording. This toolkit applies it to prose lists throughout the page.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001

<!-- Cross-Document Section Anchors -->

[docs-format]: ../../companions/documentation/shared/prose-format.md#docs-format

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-WORD-005-EOF -->
