Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-007A-EOF` as the final marker.

<a name="impl-wf-007a"></a>

### IMPL-WF-007A: Follow the typed managed resource wrapper's deadlines
- Rule: Set a positive timeout on the effective `sdk.ResourceFunc` for typed managed [Create][impl-create-timeout], [Delete][impl-delete-timeout] and, only where [Update is supported][impl-update-support], [Update][impl-update-timeout]. For a new ordinary resource use `30 * time.Minute` for each unless verified service requirements call for a different positive duration. Preserve existing positive defaults through maintenance or migration unless changing them intentionally. An omitted `Timeout` is zero, not the Plugin SDK fallback.
- Rule: Set a positive [typed managed Read timeout][impl-read-timeout] on the effective `sdk.ResourceFunc`. Use `5 * time.Minute` for a new ordinary resource. Preserve a permitted positive default during maintenance or migration unless intentionally changing it. A default above five minutes requires an explicit exception for the registered resource in the target provider's `TestResourcesSupportCustomTimeouts`. Do not apply this limit to user overrides or to the remaining Create or Update time.
- Rule: Use the wrapper's supplied `ctx` under [IMPL-WF-007]. All requests in one Create or Update and the wrapper's automatic Read on success share the remaining write deadline ([IMPL-WF-002F]). Standalone refresh uses the effective Read timeout from state, including a persisted override. The wrapper bounds a custom importer by the declared Read duration; the subsequent refresh is a separate call. Propagate required lookup and mapping failures to the caller ([IMPL-WF-002G], [IMPL-WF-002H], [IMPL-ERR-001]).
- Rule: Check the Delete default even for detachment, reset and intentional state-only release ([IMPL-WF-009]). Distinguish it from the effective timeout supplied for destroy or replacement. A destroy can retain a saved default or override. All required lookups, mutations, waits, purge and cleanup share the remaining Delete time.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] uses 30 minutes for Create and Update to allow for rate limiting and for Delete to allow for nested items. This is the toolkit default, not a universal requirement. Compare [Create][create-timeout], [shorter][update-method] and [longer][update-timeout-long] Update durations, and the [overridable `ResourceFunc` default][typed-timeout].
  - The [typed wrapper][create-timeout-wrapper] takes a pointer even for zero. The [provider test][create-timeout-test] checks presence, not positivity. The [Plugin SDK timeout lookup][plugin-sdk-timeout] returns that value before considering a fallback, and [Create dispatch][plugin-sdk-create] applies it to the context.
  - The [provider test][update-timeout-test] pairs Update with its timeout but does not reject zero. The [wrapper][read-after-update] takes the duration from the returned function, including a [delegated Update][update-delegated] with a [shared default][update-partial]. The Plugin SDK [loads timeouts from the diff before saved state][update-timeout-source] and [bounds Update by the effective duration][plugin-sdk-update-timeout].
  - The [wrapper][create-timeout-wrapper] and [provider test][create-timeout-test] also register and check Delete by pointer. The Plugin SDK [carries prior private data into a destroy plan][delete-timeout-plan] and [bounds Delete by the effective duration][plugin-sdk-delete-timeout]. Compare [state-only release][delete-timeout-release] and [a longer Delete][delete-timeout-long].
  - [`guide-new-resource.md`][guide-new-resource] uses five minutes for Read. The [provider test][read-timeout-test] enforces the upper bound and lists exceptions. Compare a [delegated default][read-timeout-delegated] and a [permitted longer Read][read-timeout-exception]. Requiring positivity is a toolkit safeguard: a non-nil zero passes the test but expires immediately when applied.
  - [Refresh][plugin-sdk-refresh] loads saved timeouts before [Read dispatch][plugin-sdk-read-timeout]. The wrapper handles [custom import][read-timeout-import] separately from Read after [Create][read-after-create] or [Update][read-after-update].

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-WF-002F]: ./IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ./IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007
[IMPL-WF-009]: ./IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[impl-create-timeout]: ../../companions/implementation/implementation-deadlines.md#impl-create-timeout
[impl-delete-timeout]: ../../companions/implementation/implementation-deadlines.md#impl-delete-timeout
[impl-read-timeout]: ../../companions/implementation/implementation-deadlines.md#impl-read-timeout
[impl-update-support]: ../../companions/implementation/implementation-update.md#impl-update-support
[impl-update-timeout]: ../../companions/implementation/implementation-deadlines.md#impl-update-timeout

<!-- External Sources and Examples -->

[create-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_backup_policy/r_create.go#L26
[create-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L68-L91
[create-timeout-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L51-L83
[delete-timeout-long]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssqlmanagedinstance/resources/mssql_managed_instance/r_delete.go#L16-L20
[delete-timeout-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L1063-L1068
[delete-timeout-release]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/web_app_active_slot/r_delete.go#L13-L22
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[plugin-sdk-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L835-L850
[plugin-sdk-delete-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L886-L901
[plugin-sdk-read-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L852-L867
[plugin-sdk-refresh]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1107-L1163
[plugin-sdk-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L552-L583
[plugin-sdk-update-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L869-L884
[read-after-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L57-L66
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[read-timeout-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/helpers/assignment_resource_base.go#L203-L266
[read-timeout-exception]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_registration/r_read.go#L89-L91
[read-timeout-import]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L102-L115
[read-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L92-L107
[typed-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L182-L197
[update-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_deployment_script_azure_cli/r_update.go#L11-L13
[update-method]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker_group/r_update.go#L17-L39
[update-partial]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/helpers/resource_deployment_script_common.go#L264-L298
[update-timeout-long]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssqlmanagedinstance/resources/mssql_managed_instance/r_update.go#L22-L26
[update-timeout-source]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L919-L935
[update-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L109-L112

<!-- IMPL-WF-007A-EOF -->
