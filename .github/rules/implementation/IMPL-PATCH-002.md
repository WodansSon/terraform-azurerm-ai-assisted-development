Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-PATCH-002-EOF` as the final marker.

<a name="impl-patch-002"></a>

### IMPL-PATCH-002: Separate Create from selective Update and default to PUT
- Rule: Determine [Update support][impl-update-support] under [IMPL-SCHEMA-020] first. When Update applies, implement it separately from Create for ordinary typed and untyped managed resources. Do not combine the callbacks or replay Create on Update. Reuse equivalent mappings under [IMPL-WF-001C] and the same SDK operation where appropriate. For an existing virtual resource, credit delegation only when both paths perform the same verified operation, with no separate object to reconcile or Create-only behavior to replay.
- Rule: Apply each independently mutable property only when Terraform plans a change to it. Use `HasChange` or equivalent effective change evidence, not raw configuration or the presence of a decoded value. A [grouped check][impl-update-changes] establishes that **any** member changed, not all. A separate check is unnecessary when the operation can only run for that property's change.
- Rule: Before returning success, apply every supported change in the same in-place plan. For [combined changes][impl-update-sequence], continue to any remaining work unless the selected path already handles it. `ConflictsWith` restricts configuration, not the changes in a switch: removing one input and setting the other can change both.
- Rule: When several requests are needed, preserve the required order under [IMPL-WF-009] and propagate failures. Do not let a later write undo an earlier one. Carry the earlier result forward when sufficient; obtain current values when the next request needs information the earlier payload cannot supply.
- Rule: Carry [supported zero and empty changes][impl-update-values] through the serialized PUT or PATCH. Do not let `GetOk`, a nonzero guard or `omitempty` discard a planned `false`, `0`, `""` or empty collection. A guard is valid when the input is invalid, omission has the same effect or another branch sends the required reset. Check whether Terraform actually plans the change under [IMPL-SCHEMA-001] before diagnosing the writer.
- Rule: Default to GET, modify and PUT the full writable payload. Return a contextual error before writing if the required lookup fails, the model is nil or information needed to preserve existing values is missing. For typed Update, distinguish missing targets from optional components and alternative locations under [IMPL-WF-002G]. Check required nested objects before use. Do not substitute empty structures, Go zero values or the plan-time snapshot for missing required remote state.
- Rule: Modify the retrieved model or build a [separate writable request][impl-update-payload] from it. Preserve unchanged and ignored properties, including required siblings. Omit read-only or write-once fields that the endpoint rejects on update. Verify that a requested removal clears its previous value. Distinguish removal from intentional non-management under [IMPL-SCHEMA-001].
- Rule: For either method, initialize the request and any required nested structures and supply required fields before applying changes as needed. An absent optional object may be created for a change that needs it. Verify what the completed request serializes: an empty object must not unintentionally reset unrelated settings.
- Rule: Use PATCH only if the API offers no PUT or the property can only be set through PATCH because PUT ignores it. Limit a property-specific exception to the properties that need it.
- Rule: In either case, no field updated by PATCH may require clearing unless the request can explicitly send the service's clear value for that field. Verify the serialized payload, including `omitempty` and custom marshaling, against the endpoint's behavior. Distinguish removal from an unrelated change ([IMPL-PATCH-001]).
- Rule: Above each PATCH request, include a comment explaining why PUT cannot be used. This documents an API constraint under [IMPL-CODE-001]; naming the HTTP method alone is not an explanation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`best-practices.md`][best-practices] under `Separate Create and Update Methods` and `Updates should default to the PUT method` requires separate methods, selective changes for `ignore_changes`, the PUT default, PATCH exceptions, clearing support and the required comment. [`guide-new-resource.md`][guide-new-resource] illustrates the sole mutable argument.
  - Compare [Create][update-create] and [Update][update-delta] using the same client operation. The [SDK change checks][update-changes] distinguish one key from any of several. The [typed decoder][read-decode] reads effective Terraform values, not a fresh API response.
  - The [SDK applies the diff][update-apply] through one Update callback, followed on success by [typed Read][read-after-update]. [Configuration conflicts][update-conflicts] do not make the change checks mutually exclusive. Tracing all writes to their combined effect is a toolkit safeguard.
  - Compare [separate requests][update-separate], a [prerequisite tier change][update-prerequisite] before the [remaining writes][update-remaining] and an [alternative branch][update-child] whose [child creation helper][update-child-create] already includes the changed protocol. These illustrate service-specific choices, not a required request count.
  - The [Plugin SDK getter][plugin-sdk-get-ok] excludes zero values. Compare an [accepted zero retry limit][update-zero-schema] and its [typed assignment][update-zero], a [disabled enum and metadata map][update-disabled] and an [explicit empty list][update-empty-list].
  - The [generated GET][update-get] allocates a model before [decoding the response][update-response]. A non-nil model alone does not establish completeness. Compare [required properties and optional initialization][update-nested], a [PUT built from retrieved fields][update-projection] and a [PATCH initialized before applying changes][update-stub]. These illustrate payload construction, not independent reasons to select PATCH.
  - The [virtual resource][update-virtual] delegates a [single operation][update-virtual-operation] with [one mutable input][update-virtual-schema]. This is provider precedent for that narrow case, not a general exemption for virtual resources.

<!-- Contract Rule References -->

[IMPL-CODE-001]: ./IMPL-CODE-001.md#impl-code-001
[IMPL-PATCH-001]: ./IMPL-PATCH-001.md#impl-patch-001
[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-020]: ./IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-009]: ./IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[impl-update-changes]: ../../companions/implementation/implementation-update.md#impl-update-changes
[impl-update-payload]: ../../companions/implementation/implementation-update-results.md#impl-update-payload
[impl-update-sequence]: ../../companions/implementation/implementation-update.md#impl-update-sequence
[impl-update-support]: ../../companions/implementation/implementation-update.md#impl-update-support
[impl-update-values]: ../../companions/implementation/implementation-update-results.md#impl-update-values

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[plugin-sdk-get-ok]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L190-L220
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[read-decode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L52-L78
[update-apply]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L977-L991
[update-changes]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L233-L274
[update-child]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/resources/managed_redis/r_update.go#L109-L127
[update-child-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/resources/managed_redis/r_expand.go#L121-L136
[update-conflicts]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L272-L284
[update-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_create.go#L20-L63
[update-delta]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_update.go#L17-L61
[update-disabled]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_update.go#L46-L56
[update-empty-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/networkmanager/resources/network_manager_ipam_pool_static_cidr/r_update.go#L42-L56
[update-get]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_get.go#L46-L50
[update-nested]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/kubernetes_fleet_update_run/r_update.go#L38-L67
[update-prerequisite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_update.go#L75-L86
[update-projection]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/nat_gateway/r_update.go#L40-L76
[update-remaining]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_update.go#L137-L152
[update-response]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go#L250-L276
[update-separate]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/oracle/resources/oracle_autonomous_database/r_update.go#L37-L83
[update-stub]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/kubernetes_cluster_extension/r_update.go#L32-L46
[update-virtual]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_update.go#L10-L16
[update-virtual-operation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_create.go#L45-L56
[update-virtual-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_schema.go#L11-L28
[update-zero]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containerapps/resources/container_app_job/r_update.go#L78-L80
[update-zero-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containerapps/resources/container_app_job/r_schema.go#L49-L54

<!-- IMPL-PATCH-002-EOF -->
