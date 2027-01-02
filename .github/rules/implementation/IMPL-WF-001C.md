Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-001C-EOF` as the final marker.

<a name="impl-wf-001c"></a>

### IMPL-WF-001C: Select typed lifecycle and lookup inputs and share equivalent mappings
- Rule: For a new ordinary typed managed resource or data source, or an explicit conversion to `sdk.Resource` or `sdk.DataSource`, return a pointer to a `tfschema`-tagged model from `ModelObject()`. Decode ordinary inputs with `metadata.Decode(&model)` and use the decoded values in managed [Create][impl-create-inputs] and supported [Update][impl-update-inputs], or in [data source Read][impl-data-source-inputs]. Return a decode failure immediately under [IMPL-ERR-001]. Reuse an effective shared decoder. A tagged model can cover just the common fields or the inputs needed for that operation.
- Rule: For new or converted typed data sources, decode before the first operation that depends on the arguments, including local selection or filtering. An independent request can run first. With no configurable inputs, skip decoding.
- Rule: For every affected typed data source, check the active model tags against its own schema. Trace arguments, including defaults and meaningful zero values, to their actual use and each promised result to its final state writer. Do not add or request fields solely because a managed resource or Azure API exposes them. Distinguish an omitted optional input with no default from an ignored selector. An output need not be decoded, but write its value when available and applicable. Neither successful decoding nor a field missing from one partial model settles the mapping.
- Rule: For Update on those resources, take ordinary new values from the plan decoded on the active Update path, not a previous Create or Read. Determine which changes to apply and which remote values to preserve under [IMPL-PATCH-002].
- Rule: For [typed Delete inputs][impl-delete-inputs], use the parsed persisted ID alone when sufficient ([IMPL-SCHEMA-006B]). When additional ordinary saved fields are needed, decode them with `metadata.Decode(&state)` and stop on error. Use the instance being destroyed, never replacement inputs or an assumed destroy configuration. Obtain required current Azure facts from the authoritative lookup, not a saved snapshot ([IMPL-WF-008]).
- Rule: Use direct Plugin SDK access only for the specific input that needs it, such as a scope key selected by the caller, `GetChange` for an old/new comparison, a raw block required by an existing expander or a write-only value under [IMPL-SCHEMA-017]. Do not require a model conversion for routine maintenance or a layout-only move.
- Rule: Match each [expand and flatten mapping][impl-mapping] to the caller's actual values, the Azure SDK fields, and the final state writer. Distinguish a decoded model field from direct Plugin SDK `ResourceData` access, even within a typed resource. Check the resulting request and state for all applicable elements and meaningful zero values, including before and after a migration. A successful conversion alone does not prove parity.
- Rule: When [expanding][impl-collections] or [flattening collections][impl-flatten], establish cardinality, element type and ordering at each level from the schema and supported operation, not the Go slice. Use the first element alone only for a proven singleton after establishing presence. Map every applicable element, keeping each block's children together. Map primitives directly and preserve map keys and their values. Filter only where the operation requires it.
- Rule: In new typed flatteners return an empty typed slice for an absent optional block and one populated element for a present singleton, including meaningful zero values. Accept an equivalent nil slice in existing code when the writer produces the same state. `MaxItems: 1` does not enforce response cardinality. Distinguish confirmed absence from incomplete required data and state-backed values under [IMPL-WF-002G] and [IMPL-WF-002H].
- Rule: Preserve meaningful list order and supported duplicates. Reconstruct a verified canonical order when required; do not sort arbitrarily. For sets, check distinct membership under the effective schema and set function ([IMPL-SCHEMA-009A]), never configuration positions. Compare the serialized request and final state for supported round trips, not just the helper's output length.
- Rule: For [mixed state writes][impl-state-writes], trace each key through direct setters and the active model tags in execution order. Propagate write errors and verify the final value, including when the API stops returning a property.
- Rule: Before adding, changing or moving a transformation, trace its callers and look for an existing implementation. Compare the inputs, defaults, handling of absent and empty values, errors and required request or state output. Reuse one implementation for equivalent behavior. Share only the common part when callers differ; keep lifecycle decisions such as whether to send a reset with the caller. Do not infer equivalence from names or similar code. If the required behavior is unclear, identify the missing evidence before consolidating.
- Rule: Within a resource package, use the same expander for equivalent Create and Update mappings and the same flattener for resource Read and List state. Reuse compatible mappings for data sources without imposing managed-state semantics on lookups. Verify each caller's available data and error handling. Do not assume List or import has saved values, or a summary contains required detail. For callers in different packages, check existing service helpers first. Use a common package both can import without a cycle, not a dependency from a resource on its registering service.
- Rule: When authoring a new split resource or explicitly migrating to the split layout under [IMPL-WF-001B], follow these [helper placement conventions][impl-helpers]: keep single-operation helpers with that operation, use `r_expand.go` and `r_flatten.go` for shared resource-package mappings, keep the typed `CustomizeDiff()` method in `r_schema.go` and put extracted diff helpers in `r_customizediff.go`. Keep simple checks inline and apply [IMPL-SCHEMA-005] to field validators. Do not create empty files or forwarding wrappers.
- Rule: During maintenance, preserve established helper placement and reuse the existing owner rather than copying it or moving unrelated code. Helper filenames are authoring defaults, not merge requirements. Assess helper behavior and risk under [REVIEW-SCOPE-005] separately from the resource declarations under [IMPL-WF-001E].
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`best-practices.md`][best-practices] explains typed decoding. [`guide-new-resource.md`][guide-new-resource] demonstrates it but permits a nil model. Requiring a model and effective decoding for new and converted implementations is a toolkit safeguard. The provider's [shared Create][import-delegated] decodes common fields and reads the caller's scope key separately.
  - [`guide-new-data-source.md`][guide-new-data-source] demonstrates a [decoded lookup target][lookup-inputs]. Another [lookup filters after enumeration][lookup-selection]. Compare a [lookup model][lookup-subset] with the [broader managed schema][lookup-resource]. The [model validator][lookup-validation] checks tags, not whether their keys exist in the schema.
  - The [decoder][read-decode] can populate earlier fields before a later field fails. A [delegated Update][update-delegated] uses a [partial model][update-partial]. Other Updates combine decoded values with [transition checks][update-prerequisite] or a [raw identity expander][update-identity].
  - The [destroy diff][delete-diff] carries prior state separately from configuration and plan. The [decoder][read-decode] skips missing fields without an error. Compare an [ID-only Delete][delete-sync], a [Read mapping][delete-input-read] supplying a [required Delete option][delete-input-option] and [direct access to a saved set][delete-input-set].
  - [`guide-list-resource.md`][guide-list-resource] shares the resource Read flattener with List. The layout guides cited in [IMPL-WF-001B] do not prescribe all helper filenames.
  - The [decoder][model-decoder] and [encoder][model-encoder] convert nested collections. [ResourceMetaData][resource-metadata] also exposes `ResourceData` for operations the model cannot cover.
  - The [typed decoder][model-set] converts a set to a slice in [hash order][plugin-sdk-set-order]. Compare [repeated and singleton blocks][create-collections] in one Create, a [set expander][create-set] and a [primitive list conversion][create-primitives].
  - Compare [nested flatteners][read-collections] and [explicit ordering][read-order]. The [list writer][plugin-sdk-list-write] stores the supplied length. The [set writer][plugin-sdk-set-write] rebuilds membership before writing state.
  - The provider uses both a [dedicated expander file][shared-expander] and a [Create-local declaration][create-expander] [called by Update][update-expander]. A [typed diff method][typed-diff] lives with the schema. `r_customizediff.go` is a toolkit choice, not a published upstream requirement.

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-005]: ./IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-006B]: ./IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-009A]: ./IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-WF-001B]: ./IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001E]: ./IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ./IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-008]: ./IMPL-WF-008.md#impl-wf-008
[REVIEW-SCOPE-005]: ../code-review/REVIEW-SCOPE-005.md#review-scope-005

<!-- Cross-Document Section Anchors -->

[impl-collections]: ../../companions/implementation/implementation-mapping.md#impl-collections
[impl-create-inputs]: ../../companions/implementation/implementation-create.md#impl-create-inputs
[impl-data-source-inputs]: ../../companions/implementation/implementation-lookup.md#impl-data-source-inputs
[impl-delete-inputs]: ../../companions/implementation/implementation-delete.md#impl-delete-inputs
[impl-flatten]: ../../companions/implementation/implementation-mapping.md#impl-flatten
[impl-helpers]: ../../companions/implementation/implementation-guide.md#impl-helpers
[impl-mapping]: ../../companions/implementation/implementation-mapping.md#impl-mapping
[impl-state-writes]: ../../companions/implementation/implementation-mapping.md#impl-state-writes
[impl-update-inputs]: ../../companions/implementation/implementation-update.md#impl-update-inputs

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[create-collections]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_queue_properties/r_create.go#L78-L134
[create-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_create.go#L75
[create-primitives]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/networkmanager/resources/network_manager/r_create.go#L78-L83
[create-set]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_job_target_group/r_create.go#L65-L96
[delete-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L1431-L1442
[delete-input-option]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/newrelic/resources/new_relic_monitor/r_delete.go#L22-L38
[delete-input-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/newrelic/resources/new_relic_monitor/r_read.go#L82-L86
[delete-input-set]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_registration/r_delete.go#L27-L42
[delete-sync]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_delete.go#L17-L34
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[import-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/helpers/assignment_resource_base.go#L68-L91
[lookup-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/relay/resources/relay_namespace/data_source.go#L102-L127
[lookup-resource]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/orchestrated_virtual_machine_scale_set/r_schema.go#L23-L75
[lookup-selection]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/subscription/resources/location/data_source.go#L93-L128
[lookup-subset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/orchestrated_virtual_machine_scale_set/data_source.go#L29-L36
[lookup-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_validate.go#L15-L35
[model-decoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L231
[model-encoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L103
[model-set]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L155-L157
[plugin-sdk-list-write]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/field_writer_map.go#L118-L160
[plugin-sdk-set-order]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/set.go#L238-L246
[plugin-sdk-set-write]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/field_writer_map.go#L285-L360
[read-collections]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_scheduled_query_rules_alert_v2/r_flatten.go#L61-L161
[read-decode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L52-L78
[read-order]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/definition.go#L117-L136
[resource-metadata]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L207
[shared-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/apimanagement/resources/api_management/r_expand.go#L169
[typed-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/apimanagement/resources/api_management_workspace_api_version_set/r_schema.go#L78
[update-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_deployment_script_azure_cli/r_update.go#L11-L13
[update-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/services/privatednsresolver/resources/private_dns_resolver_forwarding_rule/r_update.go#L59
[update-identity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry_task/r_update.go#L37-L67
[update-partial]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/helpers/resource_deployment_script_common.go#L264-L298
[update-prerequisite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_update.go#L75-L86

<!-- IMPL-WF-001C-EOF -->
