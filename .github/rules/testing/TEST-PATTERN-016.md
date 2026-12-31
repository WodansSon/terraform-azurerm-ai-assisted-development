Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-016-EOF` as the final marker.

<a name="test-pattern-016"></a>

### TEST-PATTERN-016: Identify who cleans up each acceptance-test object
- Rule: Trace the runner, steps and callbacks. For managed objects in Terraform state, rely on the framework's [deferred destroy][tests-cleanup] when usable, nonempty state is available. Do not add manual deletion or a final `Destroy: true` just to repeat teardown. Use an explicit destroy step when the scenario needs that transition, such as checking a deletion refusal or recovery.
- Rule: Distinguish destruction from verification. Normal `ResourceTest` registers `CheckDestroy` to check the tested address after successful teardown. Keep that check unless the resource's Delete semantics or the scenario explain why absence is not a valid expectation. `ResourceTestSkipCheckDestroyed` and its sequential counterpart omit that check, not Terraform destroy. `DataSourceTest` needs no absence check for the lookup; managed prerequisites still undergo teardown.
- Rule: For each object the test creates outside Terraform, establish how it is removed, including if a later step fails. Trace adoption into managed state, verified deletion with a parent or explicit test-owned cleanup. Do not assume a shared parent or a successful `CheckDestroy` covers an untracked object. Do not delete pre-existing shared infrastructure.
- Rule: Before overriding a feature, verify its effective default, test configuration, the affected Delete path and service constraints. Omission does not mean disabled. Use overrides only for a demonstrated scenario or cleanup requirement. Never recommend force deletion, purge, disabling protection or skipping verification simply to silence a failure.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] describes destruction in `Example - Resource - Basic` without a destroy step. Compare the [runners][test-runners], [post-test destroy][post-test-destroy] and [address-specific check][address-check].
  - The [nested-object test][nested-object-test] exercises refusal and parent deletion. The [policy test][policy-test] skips the absence check because [Delete leaves the policy in place][policy-delete].
  - [Feature expansion][feature-expansion] starts with [provider defaults][provider-defaults]. A [service Delete path][secret-delete] can still disallow purge.

<!-- Cross-Document Section Anchors -->

[tests-cleanup]: ../../companions/testing/testing-cleanup.md#tests-cleanup

<!-- External Sources and Examples -->

[address-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/helpers/check_destroyed.go#L17
[feature-expansion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/provider/features.go#L524
[nested-object-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/resource_test.go#L110
[policy-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/r_delete.go#L13
[policy-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/resource_test.go#L38
[post-test-destroy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new.go#L27
[provider-defaults]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/features/defaults.go
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[secret-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/r_delete.go
[test-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/testcase.go#L27

<!-- TEST-PATTERN-016-EOF -->
