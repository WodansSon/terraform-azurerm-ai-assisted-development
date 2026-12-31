Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-006A-EOF` as the final marker.

<a name="impl-schema-006a"></a>

### IMPL-SCHEMA-006A: Select the configured target for managed Create and typed data source Read
- Rule: Identify the [managed Create target][impl-create-scope] or [typed lookup target][impl-data-source-scope] from the arguments and the actual operation. Build an ID from individual segments with the matching SDK or `commonids` constructor. Validate and parse a supplied full target ID under [IMPL-SCHEMA-006] and use it directly. For an independently subscription-scoped target, use the configured provider subscription unless the operation supports and receives an explicit target override. Do not add a subscription to an ID that has none.
- Rule: When a full parent ID defines the target, inherit all ancestor segments from that parsed ID, including its subscription where present. For an operation taking a scope string, pass the parent's canonical `.ID()`. If the parent ID itself identifies the virtual resource, use it directly. Keep linked IDs independent of the target scope. Determine each segment's role from the schema and operation, not its field name.
- Rule: Enforce a verified same-subscription restriction by rejecting a mismatch before the affected lookup or write, not by replacing a supplied subscription. Do not infer that restriction or add cross-subscription support from an example. Check the configured target against the actual request and resulting state, even if both reuse one ID. For Create include the applicable import check and Resource Identity. For a lookup follow the effective search scope, selection and dependent requests; a result or miss in another scope does not establish the requested outcome ([IMPL-WF-002G]).
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-resource-ids.md`][guide-resource-ids] describes ID construction and [`guide-new-resource.md`][guide-new-resource] demonstrates provider scope. [`guide-resource-identity.md`][guide-resource-identity] distinguishes inherited segments, virtual identities and IDs without subscriptions.
  - Compare a [child of a configured parent][create-parent], a [supported subscription override][create-override] and a [separate linked scope][create-linked]. The [generated request][create-path] uses the constructed ID as its path.
  - [`guide-resource-ids.md`][guide-resource-ids] distinguishes constructing a data source ID from parsing a supplied one. [`guide-new-data-source.md`][guide-new-data-source] illustrates provider scope. Compare a [direct lookup by ID][lookup-direct], a [child inheriting its parent][lookup-parent] and a [service identifier distinct from the ARM subscription][lookup-child-key]. The [generated GET][lookup-path] sends the constructed path, so a substituted subscription can return a namesake without an error.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006]: ./IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g

<!-- Cross-Document Section Anchors -->

[impl-create-scope]: ../../companions/implementation/implementation-create.md#impl-create-scope
[impl-data-source-scope]: ../../companions/implementation/implementation-lookup.md#impl-data-source-scope

<!-- External Sources and Examples -->

[create-linked]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/app_service_environment_v3/r_create.go#L32-L59
[create-override]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/costmanagement/resources/cost_anomaly_alert/r_create.go#L33-L37
[create-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_create.go#L31-L36
[create-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_createorupdate.go#L59
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[guide-resource-ids]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md
[lookup-child-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_subscription/data_source.go#L132-L148
[lookup-direct]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_static_website/data_source.go#L77-L105
[lookup-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_volume_bucket/data_source.go#L61-L76
[lookup-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/netapp/2026-05-01/buckets/method_get.go#L21-L32

<!-- IMPL-SCHEMA-006A-EOF -->
