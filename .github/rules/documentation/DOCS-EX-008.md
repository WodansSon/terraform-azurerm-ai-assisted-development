Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-008-EOF` as the final marker.

<a name="docs-ex-008"></a>

### DOCS-EX-008: Examples must not include `terraform` or `provider` blocks
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: Omit `terraform` and `provider` blocks from examples on the four page types in [DOCS-STRUCT-006].
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples`
  - That guidance says resource and data source examples should not define a `terraform` or `provider` block

<!-- Contract Rule References -->

[DOCS-STRUCT-006]: ./DOCS-STRUCT.md#docs-struct-006

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral
[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-EX-008-EOF -->
