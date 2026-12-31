# Specialized test surfaces

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-SPECIALIZED-EOF` as the final marker. Stop if either check fails.

<a name="tests-specialized"></a>

### Specialized tests: follow the assertion

Use the linked tests for the indicated steps, not as templates for unrelated surfaces.

| Surface | Worked path |
| --- | --- |
| List, new or retrofit ([TEST-WF-003]) | The [base and filtered queries][list-filter] provision three objects, then use `Query: true` and `QueryResultChecks` on Terraform 1.14. The subscription can contain other objects; the group created by the test has exactly three. If testing exclusion, also put an object outside the filter so ignoring it fails. |
| List with required scope | With a [required group][list-schema] and no optional filter, the [group query][list-parent] is the base case. An empty scope is invalid. To prove a particular member is present, match its [exact name, group and subscription][list-identity] together on one result. A prefix can match a sibling or another parent. Result order does not matter. |
| Ephemeral ([TEST-WF-004]) | Follow the [Terraform 1.10 case][ephemeral-check] through the [configuration][ephemeral-config]. The ephemeral result feeds the `echo` provider. `ExpectKnownValue` checks `echo.test` at `data["value"]`, not persisted ephemeral state. |
| Action ([IMPL-WF-004A]) | In the [Terraform 1.14 case][action-create], applying the triggering resource reaches `after_create`. Declaring the Action alone would not invoke it. The [Terraform 1.16 case][action-destroy] actually destroys the caller to reach `before_destroy`. `caller` and `on_failure` also require 1.16. Invocation alone does not prove a specific remote effect. |
| Function ([TEST-WF-005], [TEST-WF-006]) | The [Terraform 1.8 unit test][function-check] starts only the Framework provider with `resource.UnitTest`. Trace the [public call][function-call] to its checked outputs. Include the reason in a new test file, for example `// A nested ID must return the leaf name rather than its parent.` |

**Ephemeral test-only change.** Suppose `EphemeralResources()` returns a factory whose receiver lives in `resources/example_item/ephemeral.go`. Add `resources/example_item/ephemeral_test.go` under [TEST-WF-004]. A new test at the service root would not run when targeting `resources/example_item`. Report it as misplaced, not absent. A discoverable `open_test.go` in the correct package needs no rename. If the receiver itself is at the service root, explain why that target is unsupported rather than adding a test there.

If the case already runs in the parent's [sequential suite][tests-sequential], trace its registration and result check there under [TEST-WF-008]. Do not add a second copy beside the receiver.

<!-- Contract Rule References -->

[IMPL-WF-004A]: ../../rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[TEST-WF-003]: ../../rules/testing/TEST-WF-003.md#test-wf-003
[TEST-WF-004]: ../../rules/testing/TEST-WF-004.md#test-wf-004
[TEST-WF-005]: ../../rules/testing/TEST-WF-005.md#test-wf-005
[TEST-WF-006]: ../../rules/testing/TEST-WF-006.md#test-wf-006
[TEST-WF-008]: ../../rules/testing/TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-sequential]: ./testing-sequential.md#tests-sequential

<!-- External Sources and Examples -->

[action-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/actions/virtual_machine_power/action_test.go#L17-L101
[action-destroy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/actions/data_protection_resource_guard_unlock_delete/action_test.go#L16-L98
[ephemeral-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L19-L37
[ephemeral-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L63-L78
[function-call]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L103-L123
[function-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L18-L47
[list-filter]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/analysisservices/resources/analysis_services_server/list_test.go#L16
[list-identity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/machinelearning/resources/machine_learning_registry/list_test.go#L34-L53
[list-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/virtual_network/list_test.go#L16
[list-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/virtual_network/list.go#L44-L48

<!-- TESTING-SPECIALIZED-EOF -->
