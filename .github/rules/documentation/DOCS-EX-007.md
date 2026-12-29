Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-007-EOF` as the final marker.

<a name="docs-ex-007"></a>

### DOCS-EX-007: Example naming convention (nit-level)
- Example: [Resource][docs-resource-template], [Lookup][docs-lookup-template], [Values][docs-behavior]
- **Rule**: Use `example-` for literal object names in resource and data source examples where field validation allows it, including names used to locate an existing object. Otherwise use a simple valid value ([DOCS-EX-015]/[DOCS-EX-016]). Terraform block labels are covered separately by [DOCS-EX-013].
- **Auditor behavior**: A valid literal differing only in prefix or type-derived suffix is an Observation, not an Issue or a failed validity check. Suggest the preferred value only if valid for that field and scenario. If the literal violates an actual constraint, report the violation under [DOCS-EX-016] instead, without a second naming nit. Apply [DOCS-EVID-001] to uncertain values.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Examples` → `Resources` and `Data Sources` uses the same prefix for created and looked-up objects. The nit severity and deterministic suffix are local review policy.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-013]: ./DOCS-EX-013.md#docs-ex-013
[DOCS-EX-015]: ./DOCS-EX-015.md#docs-ex-015
[DOCS-EX-016]: ./DOCS-EX-016.md#docs-ex-016

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior
[docs-lookup-template]: ../../companions/documentation/lookup.md#docs-lookup-template
[docs-resource-template]: ../../companions/documentation/resource.md#docs-resource-template

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-EX-007-EOF -->
