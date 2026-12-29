Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-FMT-004-EOF` as the final marker.

<a name="docs-fmt-004"></a>

### DOCS-FMT-004: Outer fences must contain nested code fences safely
- Example: [Formatting][docs-format]
- **Rule**: A code block containing a nested triple-backtick code block MUST use four backticks for its outer opening and closing fences.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] illustrate four-backtick Markdown wrappers around documentation containing HCL. The exact outer length is toolkit policy, not a requirement on standalone HCL fences.

<!-- Cross-Document Section Anchors -->

[docs-format]: ../../companions/documentation/shared/prose-format.md#docs-format

<!-- External Sources and Examples -->

[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md

<!-- DOCS-FMT-004-EOF -->
