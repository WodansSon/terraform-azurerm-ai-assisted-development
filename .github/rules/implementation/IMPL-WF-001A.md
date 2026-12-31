Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-001A-EOF` as the final marker.

<a name="impl-wf-001a"></a>

### IMPL-WF-001A: Identify the implementation model before suggesting code
- Rule: Resolve each Terraform surface separately. Follow its actual service or provider registration through any factory to the declaring package, receiver and interface. A filename, shared Terraform name, empty registration hook or `sdk.ResourceFunc` alone does not identify a surface. For unregistered work, use the requested kind and implementation evidence and check registration separately.
- Rule: For ordinary typed implementations, `sdk.DataSource` requires Read; `sdk.Resource` requires Create, Read and Delete, with Update supplied by `sdk.ResourceWithUpdate`. Apply managed-resource import, identity and list obligations only to managed resources.
- Rule: For a new typed managed implementation that needs [Update support][impl-update-support] under [IMPL-SCHEMA-020], explicitly assert `sdk.ResourceWithUpdate` on the concrete type registered by `Resources()`. This catches a missing method at compile time. The wrapper tests the registered value, not the declaration. Do not retrofit an assertion during maintenance of a working implementation.
- Rule: Use the checkout's specialized interfaces for list resources (`List`), ephemeral resources (`Open`), Actions (`Actions()` factory and `Invoke`) and provider-defined functions (`Run`), not managed CRUD. A framework list wrapper does not establish the parent's SDK.
- Rule: Apply [IMPL-WF-001B] before maintenance. Preserve the [registered SDK][provider-approaches] for each supported target. A layout-only move keeps the SDK, including an untyped implementation. For new ordinary surfaces apply [IMPL-WF-001] independently of placement.
- Rule: When the task is a migration away from `pluginsdk.Retry()`, `pluginsdk.StateChangeConf`, or `WaitForStateContext()`, consult the [`custom-poller-migration`](../../skills/custom-poller-migration/SKILL.md) skill rather than inventing an ad hoc polling model.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed interfaces][typed-interfaces] and [framework registration hooks][framework-hooks] distinguish surfaces. The [service registration][action-registration] returns a factory for an [Action implementing Invoke][action-invoke].
  - Compare the [explicit assertion][update-assertion] with a [base interface assertion][update-base] and a [working Update method][update-method] on the [registered value][update-registration]. Both satisfy the [wrapper's type assertion][read-after-update]. The explicit declaration for new code is a toolkit safeguard.
  - Upstream contributor guidance in [`best-practices.md`][best-practices] under `Typed vs. Untyped Resources`
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] says list resources use the framework list-resource pattern rather than the ordinary managed resource pattern
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] says `pluginsdk.StateChangeConf` has been deprecated in favor of custom pollers for the relevant LRO scenarios

<!-- Contract Rule References -->

[IMPL-SCHEMA-020]: ./IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001]: ./IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001B]: ./IMPL-WF-001B.md#impl-wf-001b

<!-- Cross-Document Section Anchors -->

[impl-update-support]: ../../companions/implementation/implementation-update.md#impl-update-support
[provider-approaches]: ../../companions/implementation/provider-guidelines.md#provider-approaches

<!-- External Sources and Examples -->

[action-invoke]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action.go
[action-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/registration.go
[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[framework-hooks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/framework_service_registration.go
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[typed-interfaces]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/resource.go
[update-assertion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/service_plan/resource.go#L16-L23
[update-base]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker_group/resource.go#L12-L18
[update-method]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker_group/r_update.go#L17-L39
[update-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/registration.go#L62-L63

<!-- IMPL-WF-001A-EOF -->
