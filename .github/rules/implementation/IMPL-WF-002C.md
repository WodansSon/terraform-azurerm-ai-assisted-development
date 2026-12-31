Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002C-EOF` as the final marker.

<a name="impl-wf-002c"></a>

### IMPL-WF-002C: Honor early ID persistence and write Resource Identity during Create and Read
- Rule: In typed managed Create, identify the operation that creates the tracked object. Call a synchronous operation directly. For an asynchronous operation use the SDK's `{Operation}CallbackThenPoll` with the [provider callback][impl-callback-identity] so `PersistIDOnCreateBeforePollingForCompletion` controls persistence after acceptance and before polling. Do not apply this requirement to preliminary validation or later updates.
- Rule: If the SDK has no applicable callback helper, trace the actual request, available ID and wait under [IMPL-WF-007]. Verify equivalent behavior with the setting both enabled and disabled before prescribing an alternative. If that cannot be established, explain the gap rather than inventing a method or assuming plain polling preserves the setting.
- Rule: For early persistence without Resource Identity, use `metadata.SetIDCallback(&id)` in typed Create. For identity-enabled resources an ID-only callback is insufficient. Use `metadata.SetIDAndIdentityCallback(&id)` (typed) or `sdk.SetIDAndIdentityCallback(meta, &id, d)` (untyped) for the default identity, or the corresponding callback for the declared identity type. Propagate callback errors and respect a nil callback when early persistence is disabled.
- Rule: On successful creation, set the Terraform ID and, for identity-enabled resources, immediately write the matching identity with `pluginsdk.SetResourceIdentityData` before any fallible follow-up or Read. This applies with or without a callback. Verify both settings before crediting an equivalent helper. Do not wait for Read to supply missing Create identity.
- Rule: For identity-enabled resources, [reconstruct the complete identity][impl-read-identity] on every successful Read of an existing object. Use the typed ID parsed from the saved or imported managed ID and the declared identity type ([IMPL-WF-002D]). Do not rely on identity supplied by Create, prior state or either importer. Propagate setter errors. Return before writing identity on confirmed removal.
- Rule: Share the Read and List transformation under [IMPL-WF-001C]. If the shared helper already writes identity, do not repeat the write. Otherwise each caller must write identity on its own resource data. Verify each List result uses that item's ID and includes its identity before result encoding ([IMPL-WF-002E]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - The Create walkthrough in [`guide-new-resource.md`][guide-new-resource] distinguishes synchronous calls from asynchronous calls with early ID persistence. The [generated client][generated-polling-client] passes nil from plain `ThenPoll`. Compare [validation and deployment][create-validation] in the same Create method.
  - [`guide-resource-identity.md`][guide-resource-identity] shows both writes in Create and a separate Read write for typed and untyped resources. Compare the [conditional callback][identity-callback], [Create completion][create-completion] and [shared flattener][shared-flattener].
  - The [SDK can reuse saved identity][identity-prior]. Its [Read checks][identity-read-checks] reject an empty identity but skip comparison with the previous identity on the first Read after import. A successful refresh alone does not prove that every key was reconstructed correctly.
  - Compare the shared writer above with a model-only flattener whose [Read][identity-caller-read] and [List][identity-caller-list] callers write identity separately.

<!-- Contract Rule References -->

[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002D]: ./IMPL-WF-002D.md#impl-wf-002d
[IMPL-WF-002E]: ./IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007

<!-- Cross-Document Section Anchors -->

[impl-callback-identity]: ../../companions/implementation/implementation-handoff.md#impl-callback-identity
[impl-read-identity]: ../../companions/implementation/implementation-identity.md#impl-read-identity

<!-- External Sources and Examples -->

[create-completion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/r_create.go#L49
[create-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/azurestackhci/resources/stack_hci_deployment_setting/r_create.go#L57-L68
[generated-polling-client]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/network/2025-07-01/virtualnetworks/method_createorupdate.go
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[identity-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/resource_id_callback.go#L20
[identity-caller-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_vault_resource_guard_association/list.go#L91-L118
[identity-caller-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_vault_resource_guard_association/r_read.go#L44-L58
[identity-prior]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L842-L866
[identity-read-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L959-L988
[shared-flattener]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/r_flatten.go#L58

<!-- IMPL-WF-002C-EOF -->
