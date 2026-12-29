Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-022-EOF` as the final marker.

<a name="docs-ex-022"></a>

### DOCS-EX-022: Data source examples must show the lookup result
- Example: [Lookup][docs-lookup-example]
- **Scope**: data source docs under `website/docs/d/**`.
- **Rule**: Look up an existing object using only the inputs needed for the selected lookup. Do not create the target. Include a Terraform `output` whose `value` shows a result of that documented `data` instance.
- **Rule**: Trace the expression, including any local values, to the lookup. A literal, an unrelated instance, or an output that only repeats a configured selector does not demonstrate a result. Accept any suitable returned value, not just `id`. Verify the field, collection access, and sensitivity under [DOCS-EVID-002], [DOCS-SHAPE-001], and [DOCS-SEC-001].
- **Auditor behavior**: Report a missing or demonstrably unrelated result as an Issue even if the lookup inputs are valid. The complete example alone can prove an absent output ([DOCS-EVID-001]). For a correction, use a verified non-sensitive result from the actual instance. If no such field can be established, identify the missing evidence rather than guessing an attribute or exposing a secret.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples` → `Data Sources` requires lookup arguments plus an output showing the result. [`guide-new-data-source.md`][guide-new-data-source] creates the target for testing but uses an existing name and returns the ID in the reference example.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EVID-002]: ./DOCS-EVID-002.md#docs-evid-002
[DOCS-SEC-001]: ./DOCS-SEC-001.md#docs-sec-001
[DOCS-SHAPE-001]: ./DOCS-SHAPE.md#docs-shape-001

<!-- Cross-Document Section Anchors -->

[docs-lookup-example]: ../../companions/documentation/lookup.md#docs-lookup-example

<!-- External Sources and Examples -->

[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-EX-022-EOF -->
