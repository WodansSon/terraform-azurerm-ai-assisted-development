Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-007-EOF` as the final marker.

<a name="test-wf-007"></a>

### TEST-WF-007: Let the acceptance framework start the local provider
- Rule: Trace the test to the runner that starts AzureRM. Keep applicable `TestData` runners such as `data.ResourceTest` and `data.DataSourceTest`. Calling `acceptance.BuildTestData` alone does not run a test. Provider-defined function unit tests follow [TEST-WF-005].
- Rule: For a [hand-built `resource.TestCase`][tests-runners] against the local provider, check `internal/acceptance` in the target revision. Where supported, use `acceptance.ParallelTest` for a parallel case and `acceptance.Test` for a non-parallel case instead of calling `resource.ParallelTest` or `resource.Test` directly. Preserve the scheduling constraint, Terraform version checks, steps and assertions.
- Rule: Do not supply the local AzureRM `ProtoV5ProviderFactories` on a case the wrapper configures. It assigns that map rather than merging it. Preserve required additional providers, such as `ProtoV6ProviderFactories: acceptance.EchoProviderFactories()` for an ephemeral result check. If another factory would be overwritten, establish how the checkout supports it before migrating; do not silently drop it.
- Rule: For a revision without the wrappers, follow its own harness. If the runner, provider under test or factory behavior cannot be established, state what is missing. Do not infer support from a sibling test or apply this rule to the framework's own delegation calls.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] under `Adding Tests` uses the parallel wrapper. [`guide-list-resource.md`][guide-list-resource] uses the non-parallel wrapper. [The framework change][framework-change] updated both examples and the corresponding tests.
  - [The wrappers][framework-wrappers] configure refresh after apply, recorder cleanup when enabled, and test-specific local factories. [An ephemeral test][ephemeral-test] also needs `echo`.

<!-- Contract Rule References -->

[TEST-WF-005]: ./TEST-WF-005.md#test-wf-005

<!-- Cross-Document Section Anchors -->

[tests-runners]: ../../companions/testing/testing-runners.md#tests-runners

<!-- External Sources and Examples -->

[ephemeral-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/4177a364b96bde2766b05d02f21cfe6b4d83317d/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L25
[framework-change]: https://github.com/hashicorp/terraform-provider-azurerm/commit/4177a364b96bde2766b05d02f21cfe6b4d83317d
[framework-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/4177a364b96bde2766b05d02f21cfe6b4d83317d/internal/acceptance/testing.go#L100
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md

<!-- TEST-WF-007-EOF -->
