Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-000-EOF` as the final marker.

<a name="docs-ex-000"></a>

### DOCS-EX-000: Resource, data source, list, and ephemeral examples must be functional
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [List][docs-list], [Ephemeral][docs-ephemeral]
- **Rule**: Require a working example for the documented scenario, not a separate scenario per supporting block. Check resource setup under [DOCS-EX-003], lookup results under [DOCS-EX-022], List queries under [DOCS-EX-023] and ephemeral reads under [DOCS-EX-024].
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples`
  - The `Resources` and `Data Sources` subsections distinguish a clean resource plan from an existing-object lookup. The toolkit covers list and ephemeral examples under [DOCS-EX-023] and [DOCS-EX-024].

<!-- Contract Rule References -->

[DOCS-EX-003]: ./DOCS-EX-003.md#docs-ex-003
[DOCS-EX-022]: ./DOCS-EX-022.md#docs-ex-022
[DOCS-EX-023]: ./DOCS-EX-023.md#docs-ex-023
[DOCS-EX-024]: ./DOCS-EX-024.md#docs-ex-024

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral
[docs-list]: ../../companions/documentation/list.md#docs-list
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-EX-000-EOF -->
