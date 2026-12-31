Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-001-EOF` as the final marker.

<a name="test-pattern-001"></a>

### TEST-PATTERN-001: Prove existence with the minimum valid resource configuration
- Rule: In [`basic`][tests-basic], configure only required arguments and blocks, recursively. Include a schema-optional input only when a constraint or verified service requirement makes it mandatory for the minimum valid configuration. For `ExactlyOneOf` or another mandatory choice, supply only the minimum valid alternative. Omit optional tags, descriptions, blocks and explicit defaults.
- Rule: Do not opt into extra features in `basic` and then treat their dependencies as required. Exercise optional behavior in `complete` or a focused scenario. Apply the minimum to the resource under test, not to unrelated setup or the number of assertions.
- Rule: Apply [TEST-PATTERN-002] to `basic` as to other managed-resource scenarios. Minimal configuration does not waive the Azure existence check.
- Rule: For typed and untyped resources alike, implement the checkout's `types.TestResource` interface on the test helper. Its current [`Exists` method][tests-existence] takes `context.Context`, `sdk.ClientProvider` and `*pluginsdk.InstanceState` and returns `(*bool, error)`. A concrete `*clients.Client` parameter does not satisfy it.
- Rule: Parse the Terraform state ID for the resource under test and use the supplied context and service client accessor for the lookup. Return a non-nil boolean pointer on success. Only report absence when the lookup confirms it; propagate parsing errors and other lookup failures.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] specifies the minimum possible configuration under `Example - Resource - Basic` and shows `ExistsInAzure(r)`. [`guide-new-resource.md`][guide-new-resource] shows the helper implementation.
  - The [test interface][test-interface] and [existence check][existence-check] apply to both [typed][typed-test] and [untyped][untyped-test] examples in the same [service registration][network-registration].

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002

<!-- Cross-Document Section Anchors -->

[tests-basic]: ../../companions/testing/testing-create.md#tests-basic
[tests-existence]: ../../companions/testing/testing-create.md#tests-existence

<!-- External Sources and Examples -->

[existence-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/helpers/exists.go
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[network-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/registration.go
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[test-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/types/resource.go#L13
[typed-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/custom_ip_prefix/resource_test.go
[untyped-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/resource_test.go

<!-- TEST-PATTERN-001-EOF -->
