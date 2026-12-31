Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-004A-EOF` as the final marker.

<a name="impl-wf-004a"></a>

### IMPL-WF-004A: Register Actions by their public Terraform type
- Rule: For a new Action, create a dedicated `actions/{{ACTION_NAME}}/` package in the owning service. As a toolkit naming convention, use the intended Terraform type with only the leading `azurerm_` removed for both the directory and Go package. Preserve word order. Keep existing package names during maintenance. Never rename a public type to match a package.
- Rule: Under [IMPL-WF-001D], return the [Action factory][impl-actions] from `Registration.Actions()`, not its result. `Metadata` must set `TypeName` to the intended nonempty Terraform type, unique among all Actions in the same provider mode. Resolve the exposed name from `Metadata`, not the package or filename.
- Rule: Implement `sdk.Action` with `Metadata`, `Schema`, `Configure` and `Invoke`. Configure the receiver that runs `Invoke` and verify any required operation client under [IMPL-WF-006A]. `ModifyPlan`, `ValidateConfig` and `ConfigValidators` are optional.
- Rule: Include invocation acceptance tests alongside each new Action and a page under `website/docs/actions/`. Gate tests on the Terraform features used by the invocation, not just the minimum version supporting Actions.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [service registration][action-registration] returns an [Action factory][action-invoke]. The [AzureRM interface][action-sdk] adds configuration to the [Framework interface][action-interface]. The Framework [indexes Actions by type][action-names] and [configures the receiver before invocation][action-configure].
  - [Existing package and type names can differ][action-package]. Exact matching for new packages is a toolkit convention, not a published HashiCorp requirement.
  - Compare the [Action reference page][action-docs] and [Terraform 1.14 invocation tests][action-tests] with [tests requiring Terraform 1.16 features][action-trigger-tests].

<!-- Contract Rule References -->

[IMPL-WF-001D]: ./IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-006A]: ./IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[impl-actions]: ../../companions/implementation/implementation-actions.md#impl-actions

<!-- External Sources and Examples -->

[action-configure]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_invokeaction.go#L49-L83
[action-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/actions/virtual_machine_power.html.markdown
[action-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/action/action.go#L8
[action-invoke]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/actions/virtual_machine_power/action.go
[action-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_actions.go#L56-L93
[action-package]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedredis/actions/managed_redis_flush_databases/action.go#L73
[action-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/registration.go
[action-sdk]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/action.go#L13-L45
[action-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/actions/virtual_machine_power/action_test.go#L23
[action-trigger-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/actions/data_protection_resource_guard_unlock_delete/action_test.go#L16-L29

<!-- IMPL-WF-004A-EOF -->
