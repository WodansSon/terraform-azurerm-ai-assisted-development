Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EVID-002-EOF` as the final marker.

<a name="docs-evid-002"></a>

### DOCS-EVID-002: Verify schema-backed behavior on the documented object
- Example: [Values][docs-behavior]
- **Rule**: For a managed resource, data source, list resource, or ephemeral resource, check the effective schema at the exact nested path. This includes supporting blocks in examples.
- **Rule**: Trace claims beyond the schema through the relevant validation, plan, request, or final state mapping. Check query scope and returned collections where applicable. Apply the same checks to typed and direct Plugin SDK access.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] distinguishes configurable arguments from returned attributes and applies ordering to both implementation styles. Tracing the public result is a toolkit safeguard.

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-EVID-002-EOF -->
