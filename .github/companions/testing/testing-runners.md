# Runner selection and local provider startup

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-RUNNERS-EOF` as the final marker. Stop if either check fails.

<a name="tests-runners"></a>

### Hand-built acceptance tests

Under [TEST-WF-007] in the [testing contract](../../contracts/testing.md), the deciding call is the one that runs the case. The [basic test][tests-round-trip] already uses `data.ResourceTest`. The examples below instead build a `resource.TestCase` by hand. Each `steps` variable holds the scenario's existing `[]resource.TestStep`.

**Parallel write-only test.** For [rotation and source switching][tests-write-only], replace the direct `resource.ParallelTest` call and its explicit AzureRM `ProtoV5ProviderFactories` initializer together. Keep the Terraform 1.11 gate on each case:

```go
acceptance.ParallelTest(t, resource.TestCase{
	TerraformVersionChecks: []tfversion.TerraformVersionCheck{
		tfversion.SkipBelow(version.Must(version.NewVersion("1.11.0"))),
	},
	Steps: steps,
})
```

**Non-parallel list query.** A case previously run by `resource.Test` does not become parallel just because it uses the same provider. Here the steps include setup, queries and result checks:

```go
acceptance.Test(t, resource.TestCase{
	TerraformVersionChecks: []tfversion.TerraformVersionCheck{
		tfversion.SkipBelow(tfversion.Version1_14_0),
	},
	Steps: steps,
})
```

**Additional provider.** In an ephemeral test that reads the result through `echo`, keep `ProtoV6ProviderFactories: acceptance.EchoProviderFactories(),` inside the case alongside the Terraform 1.10 gate and state checks. The wrapper supplies AzureRM, not `echo`. Removing every factory would break the assertion.

**Older checkout.** The [earlier ephemeral case][legacy-ephemeral-runner] predates both wrappers. There, keep `resource.ParallelTest` with its explicit v5 AzureRM and v6 echo setup. On a checkout with the wrappers, use `acceptance.ParallelTest` and retain the separate echo factory as above. If the harness is unavailable for inspection, report that gap instead of assuming the older path applies.

**Required v5 provider.** Suppose setup uses `provider = azurerm-alt`. The current hand-built wrappers assign a new v5 map containing `azurerm` and `azurerm-alt`. The setup still works, but a third v5 provider supplied only in the original map would disappear. If a step needs that provider, establish a supported way to supply it before converting the case. An unused key needs no replacement. The v6 echo map is independent.

<!-- Contract Rule References -->

[TEST-WF-007]: ../../rules/testing/TEST-WF-007.md#test-wf-007

<!-- Cross-Document Section Anchors -->

[tests-round-trip]: ./testing-import.md#tests-round-trip
[tests-write-only]: ./testing-write-only.md#tests-write-only

<!-- External Sources and Examples -->

[legacy-ephemeral-runner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/b023e6cc644b28e212a41cc12e1d59fa04bbeb20/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L23-L41

<!-- TESTING-RUNNERS-EOF -->
