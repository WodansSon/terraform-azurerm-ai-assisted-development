Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-007-EOF` as the final marker.

<a name="impl-wf-007"></a>

### IMPL-WF-007: Preserve operation deadlines and polling behavior
- Rule: Identify the registered implementation under [IMPL-WF-001A]. Apply these shared checks together with [IMPL-WF-007A] for typed managed resources, [IMPL-WF-007B] for untyped managed Create or [IMPL-WF-007C] for typed data sources. Resolve the default and effective context separately, even for synchronous and delegated callbacks.
- Rule: Preserve the [operation context][errors-timeouts], including its deadline and cancellation, through helpers, prerequisites, requests, polling and follow-up work. Honor shorter and longer user overrides within the caller's deadline. Do not detach work, reapply the default or restart the operation timeout. For a separate check with a shorter budget, derive its context from `ctx`, release it after the check and continue with the parent context.
- Rule: Trace the request and its completion condition in the checkout's client. Distinguish a [request retry][errors-retries] from waiting for an accepted operation. A 429 alone does not justify a custom poller. Do not resubmit an accepted write to check its status.
- Rule: Check the request error first and wait for an accepted asynchronous operation to complete. In typed Create, save the ID and applicable identity ([IMPL-WF-002C]) before any [follow-up readiness check][impl-create-readiness]. Stop on a request, callback, polling or readiness failure and preserve the failing phase ([IMPL-ERR-001]).
- Rule: For each [typed managed Update write][impl-update-completion] or [typed Delete operation][impl-delete-completion], inspect the actual SDK method and response. Call a synchronous operation directly. For a long-running operation use the generated `{Operation}ThenPoll` helper. If only a response poller is available, wait on it with `PollUntilDone(ctx)`. Preserve an existing equivalent wait that checks both request and polling errors. Neither the method name nor the HTTP status alone establishes completion.
- Rule: Finish each Update or Delete prerequisite, including any required service readiness or consistency check, before dependent work ([IMPL-WF-009]). Apply this separately to detachment, reset, deletion, purge and cleanup. Return success only after all required operations and waits succeed. The wrapper's Read cannot complete an outstanding Update, and Delete has no follow-up Read ([IMPL-WF-002G]).
- Rule: Respect the developer's choice of service-specific waits. SDK success can precede readiness. Do not add or remove a wait based only on matching status checks, an exposed field or another implementation. Preserve the chosen behavior unless a change is requested or evidence establishes a defect ([IMPL-EVID-002], [IMPL-EVID-003]).
- Rule: Use an existing SDK poller directly. For a service `pollers.PollerType`, use `pollers.NewPoller` unless the operation requires a different error policy. Verify which errors are retryable before enabling or removing retries. Call the resulting poller's `PollUntilDone(ctx)` method and propagate its error.
- Rule: Establish the service's pending, successful, failed and cancelled outcomes before mapping them. A terminal failure or cancellation must surface as an error, not as pending or success. For a migration, preserve the initial delay, subsequent intervals, timeout budget, completion criteria and error behavior. If parity is unclear or requires a behavior change, identify the gap and obtain approval before changing it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Reapplying a default can truncate a longer [override][typed-timeout]. Restarting a [provider timeout][untyped-timeouts] can extend an operation past its original deadline even if Terraform cancellation still works.
  - [`guide-new-resource.md`][guide-new-resource] points to a [custom status check][custom-status-check]. Its [caller][poller-create] sets the initial delay separately from the interval returned by `Poll`.
  - The vendored [interface][poller-interface] and [polling loop][polling-loop] define the result, terminal errors and deadline check. A [generated client][generated-polling-client] exposes both a response poller and helpers that wait internally.
  - The Update section of [`guide-new-resource.md`][guide-new-resource] demonstrates a synchronous request and directs authors to `ThenPoll` for long-running operations. Compare a [direct Update][update-delta] that [decodes the result][update-sync] with a [generated operation][update-async] that can [select a poller even on HTTP 200][update-poller]. Crediting verified equivalent waits is a toolkit safeguard.
  - This [typed Update][update-readiness] waits for provisioning and then checks [service readiness][create-readiness-poller]. Another [Update waits before dependent work][update-dependent]. Neither example establishes a readiness requirement for another service.
  - Compare a [synchronous Delete][delete-sync-client] with a [Delete returning a poller][delete-async]. Both accept HTTP 204, but the latter [selects a deletion poller][delete-poller] even without a polling URI. A [separate consistency check][delete-consistency] after `DeleteThenPoll` observes propagation without repeating the DELETE.
  - This [typed Create][create-readiness] saves ID and identity after the SDK operation completes. Its [service poller][create-readiness-poller] checks a different state that can still be pending.
  - A [pre-delete check][pre-delete-check] returns an in-progress result with an error while children are visible. Its [caller][poller-delete] explicitly enables retries for that check, not for the subsequent delete. This illustrates the error policy, not a template for choosing the parent context.

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-EVID-003]: ./IMPL-EVID-003.md#impl-evid-003
[IMPL-WF-001A]: ./IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-002C]: ./IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-007A]: ./IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ./IMPL-WF-007B.md#impl-wf-007b
[IMPL-WF-007C]: ./IMPL-WF-007C.md#impl-wf-007c
[IMPL-WF-009]: ./IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[errors-retries]: ../../companions/implementation/error-patterns.md#errors-retries
[errors-timeouts]: ../../companions/implementation/error-patterns.md#errors-timeouts
[impl-create-readiness]: ../../companions/implementation/implementation-handoff.md#impl-create-readiness
[impl-delete-completion]: ../../companions/implementation/implementation-delete.md#impl-delete-completion
[impl-update-completion]: ../../companions/implementation/implementation-update-results.md#impl-update-completion

<!-- External Sources and Examples -->

[create-readiness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_instance_cosmosdb_account/r_create.go#L85-L104
[create-readiness-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/custompollers/data_protection_backup_instance_poller_20260601.go#L36-L70
[custom-status-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/maps/custompollers/maps_account_poller.go
[delete-async]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/machinelearningservices/2025-06-01/workspaces/method_delete.go#L52-L99
[delete-consistency]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/gallery_application_version/r_delete.go#L27-L39
[delete-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/resourcemanager/poller.go#L55-L62
[delete-sync-client]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_delete.go#L49-L77
[generated-polling-client]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/network/2025-07-01/virtualnetworks/method_createorupdate.go
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[poller-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/maps/resources/maps_account/r_create.go
[poller-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_delete.go
[poller-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/pollers/interface.go
[polling-loop]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/pollers/poller.go
[pre-delete-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/custompollers/resource_group_prevent_delete_poller.go
[typed-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L182-L197
[untyped-timeouts]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/timeouts/determine.go
[update-async]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/dataprotection/2026-06-01/backupinstanceresources/method_backupinstancescreateorupdate.go#L53-L116
[update-delta]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_update.go#L17-L61
[update-dependent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/resources/managed_redis/r_update.go#L83-L108
[update-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/resourcemanager/poller.go#L16-L52
[update-readiness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/resources/data_protection_backup_instance_cosmosdb_account/r_update.go#L57-L71
[update-sync]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/apimanagement/2024-05-01/workspace/method_createorupdate.go#L50-L88

<!-- IMPL-WF-007-EOF -->
