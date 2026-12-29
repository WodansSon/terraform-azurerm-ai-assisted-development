Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-005-EOF` as the final marker.

<a name="docs-arg-005"></a>

### DOCS-ARG-005: Validations must be documented (when constraining user input)
- Example: [Values][docs-none]
- **Rule**: Describe the accepted Terraform inputs in their public units using [DOCS-WORD-002]. Resolve validator helpers and conversions. Preserve discrete choices, bounds, and exclusions. State only a proven limit when just one bound is known.
- **Rule**: List the supported subset, not every SDK constant. Include `None` if selectable, not when it only represents omission in the API or a computed result. Apply [DOCS-ATTR-003] to outputs.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Descriptions` distinguishes lists, single values, and ranges and shows units with the validated input.

<!-- Contract Rule References -->

[DOCS-ATTR-003]: ./DOCS-ATTR.md#docs-attr-003
[DOCS-WORD-002]: ./DOCS-WORD-002.md#docs-word-002

<!-- Cross-Document Section Anchors -->

[docs-none]: ../../companions/documentation/behavior.md#docs-none

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-ARG-005-EOF -->
