Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-FMT-003-EOF` as the final marker.

<a name="docs-fmt-003"></a>

### DOCS-FMT-003: Use the most specific code fence language
- Example: [Formatting][docs-format]
- **Rule**: Choose the language that matches the snippet. Terraform configuration on every reference page MUST use `hcl`, including current and legacy function pages.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [reference documentation standards][reference-documentation-standards] under `Code Fences` prescribe `hcl` for resources and data sources. The toolkit extends that convention to all reference pages so the same configuration uses the same label. The [current function example][function-scalar-page] uses `terraform`; the published standard excludes functions.

<!-- Cross-Document Section Anchors -->

[docs-format]: ../../companions/documentation/shared/prose-format.md#docs-format

<!-- External Sources and Examples -->

[function-scalar-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/normalise_resource_id.html.markdown
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-FMT-003-EOF -->
