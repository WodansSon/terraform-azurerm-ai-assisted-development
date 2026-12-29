Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-024-EOF` as the final marker.

<a name="docs-ex-024"></a>

### DOCS-EX-024: Ephemeral-resource examples must demonstrate ephemeral reads
- Example: [Ephemeral][docs-ephemeral]
- **Scope**: ephemeral-resource docs under `website/docs/ephemeral-resources/**`.
- **Rule**: Use `ephemeral "azurerm_<name>" "example"` for the documented read. Resource and data source blocks may supply its inputs, not replace it.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The tracked upstream contributor docs do not currently expose a dedicated contributor topic for ephemeral-resource reference pages
  - Upstream provider docs under `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/key_vault_secret.html.markdown`
  - Upstream provider docs under `hashicorp/terraform-provider-azurerm/website/docs/ephemeral-resources/key_vault_certificate.html.markdown`

<!-- Cross-Document Section Anchors -->

[docs-ephemeral]: ../../companions/documentation/ephemeral.md#docs-ephemeral

<!-- DOCS-EX-024-EOF -->
