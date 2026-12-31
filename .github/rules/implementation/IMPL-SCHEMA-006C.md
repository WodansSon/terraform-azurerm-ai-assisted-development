Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-006C-EOF` as the final marker.

<a name="impl-schema-006c"></a>

### IMPL-SCHEMA-006C: Publish a stable Terraform ID for a successful typed data source Read
- Rule: On every successful lookup, including a permitted empty result ([IMPL-WF-002G]), write a non-empty [Terraform ID][impl-data-source-id] for what the data source returns. Check the final `.id` independently of the request target ([IMPL-SCHEMA-006A]) and encoded attributes. Use `metadata.SetID(id)` for a typed ID. An equivalent `ResourceData.SetId` or delegated write counts. Apply [IMPL-SCHEMA-006] to ARM IDs.
- Rule: For one object, identify the selected object, even when the request lists its siblings. Use the parent ID for a setting identified by that parent. For a collection or provider-scoped lookup, use the effective scope when it identifies the result. Where the query itself identifies the result, derive a deterministic ID from its non-sensitive identifying inputs. Distinct Terraform addresses can share a scope ID. Do not require every filter in the ID, an ARM path for a non-ARM result or managed Resource Identity.
- Rule: Preserve the established valid ID format unless explicitly correcting it. Equivalent reads of the same logical result must yield the same ID. Do not generate a fresh value per read or depend on incidental result ordering. A genuine change of selected object is not ID instability.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-data-source.md`][guide-new-data-source] illustrates an object ID. Compare a [selected item][lookup-selection], a [parent-owned setting][lookup-direct], a [scoped collection][lookup-empty] and a [query ID][lookup-query]. A changing `.id` can trigger an update or replacement in a dependent resource.
  - The [data source wrapper][lookup-wrapper] delegates Read. With an empty ID, [state construction][lookup-state] returns nil before the [Plugin SDK fallback][lookup-apply] can supply a placeholder. Encoding attributes alone can therefore leave Terraform with null values and no error.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006]: ./IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006A]: ./IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g

<!-- Cross-Document Section Anchors -->

[impl-data-source-id]: ../../companions/implementation/implementation-lookup-results.md#impl-data-source-id

<!-- External Sources and Examples -->

[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[lookup-apply]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1073-L1100
[lookup-direct]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_static_website/data_source.go#L77-L105
[lookup-empty]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/managed_disks/data_source.go#L265-L318
[lookup-query]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_keys/data_source.go#L172-L224
[lookup-selection]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/subscription/resources/location/data_source.go#L93-L128
[lookup-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L425-L434
[lookup-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_data_source.go#L51-L59

<!-- IMPL-SCHEMA-006C-EOF -->
