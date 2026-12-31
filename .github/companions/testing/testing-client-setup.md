# Client callbacks, deadlines and cancellation

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-CLIENT-SETUP-EOF` as the final marker. Stop if either check fails.

<a name="tests-client-setup"></a>

#### Direct client setup

When a prerequisite supplies the parent ID, create a test-owned child outside Terraform with a distinguishable initial value. Apply the configuration against that same child and check the changed field. Trace [cleanup even if adoption fails][tests-cleanup].

```go
func TestAcc{{RESOURCE_NAME}}_featureFlaggedBranch(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_{{RESOURCE_SLUG}}", "test")
    r := {{RESOURCE_HELPER}}{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.prerequisites(data),
            Check: acceptance.ComposeTestCheckFunc(
                data.CheckWithClientForResource(r.createOutsideTerraform(data), "azurerm_{{PREREQUISITE_RESOURCE_TYPE}}.test"),
            ),
        },
        {
            Config: r.featureEnabled(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("{{FIELD_NAME}}").HasValue("{{EXPECTED_VALUE}}"),
            ),
        },
        data.ImportStep(),
    })
}
```

Here `createOutsideTerraform` returns the harness's `acceptance.ClientCheckFunc`. In this illustrative callback, `r.setupRequest` builds the service-specific ID and payload from the prerequisite state and test data; `serviceclient` is the service's `client` package and `ExampleClient` stands for its generated client. The 30-minute bound illustrates one operation, not a harness default.

```go
func (r ExampleResource) createOutsideTerraform(data acceptance.TestData) acceptance.ClientCheckFunc {
	return func(ctx context.Context, clients sdk.ClientProvider, state *pluginsdk.InstanceState) error {
		id, payload, err := r.setupRequest(data, state)
		if err != nil {
			return err
		}
		client := serviceclient.From(clients).ExampleClient
		pollCtx, cancel := context.WithTimeout(ctx, 30*time.Minute)
		defer cancel()
		return client.CreateOrUpdateThenPoll(pollCtx, id, payload)
	}
}
```

**Resource-Scoped Variant:**
```go
{
    Config: r.prerequisites(data),
    Check: acceptance.ComposeTestCheckFunc(
        data.CheckWithClientForResource(r.prepareRelatedResource(data), "azurerm_{{RELATED_RESOURCE_TYPE}}.source"),
        data.CheckWithClientForResource(r.mutateRelatedResource(data), "azurerm_{{RELATED_RESOURCE_TYPE}}.source"),
    ),
},
```

That resource-scoped form is the pattern to use when the pre-existing remote setup or mutation needs the state of a related Terraform-managed object instead of `data.ResourceName`.

Use the helper variants this way:

- use `CheckWithClientForResource(...)` when setup depends on a related Terraform-managed prerequisite resource
- use `CheckWithClientWithoutResource(...)` when no Terraform state object is needed; its callback receives `nil` state, so use inputs captured by the callback instead
- use `CheckWithClient(...)` when the main resource is already in state and you are mutating a related remote object, not when proving a create-time pre-existing-remote-object branch

**Troubleshooting callback failures** (see [TEST-PATTERN-012] in the [testing contract](../../contracts/testing.md)):

- **Missing deadline:** In the [client setup example][tests-client-setup], `client.CreateOrUpdateThenPoll(ctx, id, payload)` would pass the unbounded callback context through if the provider did not supply a deadline. Passing `pollCtx` instead adds a deadline without losing parent cancellation or extending an earlier deadline.
- **Subscription quota exhausted:** A longer timeout does not free capacity. When tests compete for the same quota, use a [shared sequential suite][tests-sequential]. `-parallel=1` affects one test binary and `-p=1` limits packages for one invocation. Neither changes suite ownership or coordinates independent jobs.

Unlike [duplicate Create][tests-requires-import], an overwrite test expects the second operation to succeed. Keep one managed owner for the target.

<!-- Contract Rule References -->

[TEST-PATTERN-012]: ../../rules/testing/TEST-PATTERN-012.md#test-pattern-012

<!-- Internal Section Anchors -->

[tests-client-setup]: #tests-client-setup

<!-- Cross-Document Section Anchors -->

[tests-cleanup]: ./testing-cleanup.md#tests-cleanup
[tests-requires-import]: ./testing-create.md#tests-requires-import
[tests-sequential]: ./testing-sequential.md#tests-sequential

<!-- TESTING-CLIENT-SETUP-EOF -->
