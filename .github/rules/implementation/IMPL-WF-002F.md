Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002F-EOF` as the final marker.

<a name="impl-wf-002f"></a>

### IMPL-WF-002F: Refresh managed state once after successful Create or typed Update
- Rule: Trace the handoff from [Create][impl-create-handoff] or [typed Update][impl-update-handoff] through the registered handler. In `sdk.Resource` Create and Update, finish the required work and return its result. Do not invoke lifecycle Read directly or through a helper. The typed wrapper skips Read on error and otherwise returns Read's result using the same context and remaining write deadline, not a fresh Read timeout. In untyped Create without that wrapper, explicitly return the result of Read after success.
- Rule: In Create, complete the ID and applicable identity writes under [IMPL-WF-002C]. In both operations, complete required follow-up work under [IMPL-WF-007]. A prerequisite GET or readiness check is not a lifecycle refresh. Propagate failures without continuing to refresh.
- Rule: When only the write response supplies a required state-backed output, save the new value before returning success. Propagate state write errors. Preserve the applicable value through Read's final mapping ([IMPL-WF-001C], [IMPL-WF-002H]), not a previous value superseded by Update. Never persist write-only inputs ([IMPL-SCHEMA-017]).
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed interface][typed-create] describes automatic Read. The [Plugin SDK][plugin-sdk-create] supplies the Create deadline and the [wrapper][read-after-create] dispatches both functions. Compare an [untyped return][untyped-create-read] and the two paths in [`guide-resource-identity.md`][guide-resource-identity]. Treating a duplicate lifecycle Read as blocking is a toolkit decision.
  - The [Update interface][update-interface] and [wrapper][read-after-update] explain the successful return in [`guide-new-resource.md`][guide-new-resource]. A [Create follow-up][create-output] and a [later Update][update-output] save a generated output that [Read retains][read-output] because GET cannot supply it.

<!-- Contract Rule References -->

[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002C]: ./IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002H]: ./IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007

<!-- Cross-Document Section Anchors -->

[impl-create-handoff]: ../../companions/implementation/implementation-handoff.md#impl-create-handoff
[impl-update-handoff]: ../../companions/implementation/implementation-handoff.md#impl-update-handoff

<!-- External Sources and Examples -->

[create-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_create.go#L78-L101
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[plugin-sdk-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L835-L850
[read-after-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L57-L66
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[read-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_read.go#L31-L48
[typed-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L78-L81
[untyped-create-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_create.go#L139
[update-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L127-L139
[update-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_update.go#L66-L96

<!-- IMPL-WF-002F-EOF -->
