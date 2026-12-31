Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-015-EOF` as the final marker.

<a name="impl-schema-015"></a>

### IMPL-SCHEMA-015: Group semantically related arguments when a flat schema would scatter one conceptual setting family
- Rule: When a resource has a large set of arguments and the Azure Portal or CLI groups a subset into a coherent settings area, prefer introducing a Terraform block or equivalent grouped shape when that materially reduces cognitive load.
- Rule: Do not preserve a fully flat schema by default when grouping the related settings would make the Terraform surface clearer without hiding real API semantics.
- Rule: For a [new SKU configuration][schema-sku], count independent Terraform inputs that [set the same SKU][azure-sku], including optional inputs with defaults. Exclude derived values, fixed request members and computed-only outputs. If the service fixes the SKU and users have no choice, expose no configurable SKU. For one input use a top-level `sku` argument, not `sku_name` or a wrapper. For multiple inputs use one singleton `sku` block, not separate top-level arguments.
- Rule: Preserve shipped SKU paths during maintenance, package moves and SDK conversions ([IMPL-SCHEMA-019]). Honour the documented service-confirmed expansion case in [IMPL-SCHEMA-011]. Otherwise deviate only for a verified technical constraint: document why the standard SKU shape cannot work and how the alternative preserves the inputs ([IMPL-EVID-002]). Neither an SDK object nor a sibling's spelling is an exception.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] recommends considering Portal or CLI grouping and describes two shapes under `SKU fields`. The toolkit makes the SKU choice mandatory so the schema reflects what users can configure, not how Azure encodes it. Compare a [fixed request][schema-sku-fixed], a [single argument][schema-sku-argument] and a [block with optional capacity][schema-sku-block].

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-011]: ./IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[azure-sku]: ../../companions/implementation/azure-sku.md#azure-sku
[schema-sku]: ../../companions/implementation/schema-sku.md#schema-sku

<!-- External Sources and Examples -->

[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[schema-sku-argument]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_discovery_workspace/r_schema.go#L105-L114
[schema-sku-block]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_standalone_gateway/r_schema.go#L33-L58
[schema-sku-fixed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_edge_action/r_create.go#L48-L52

<!-- IMPL-SCHEMA-015-EOF -->
