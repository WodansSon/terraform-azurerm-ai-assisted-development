# Action registration

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-ACTIONS-EOF` as the final marker. Stop if either check fails.

<a name="impl-actions"></a>

##### Action registration

For a new `azurerm_example_item_restart` Action, [IMPL-WF-004A] gives `actions/example_item_restart/` and `package example_item_restart`. The [service hook][impl-framework-services] returns `example_item_restart.RegisterAction` without calling it. In `action.go`, the factory returns the receiver that implements `Schema` and `Invoke`:

```go
package example_item_restart

type Action struct {
	sdk.ActionMetadata
}

var _ sdk.Action = &Action{}

func RegisterAction() action.Action {
	return &Action{}
}

func (a *Action) Metadata(_ context.Context, _ action.MetadataRequest, resp *action.MetadataResponse) {
	resp.TypeName = "azurerm_example_item_restart"
}

func (a *Action) Configure(ctx context.Context, req action.ConfigureRequest, resp *action.ConfigureResponse) {
	a.Defaults(ctx, req, resp)
}
```

In this example, `Invoke` obtains `serviceclient.From(a.Client).ItemsClient` from the configured receiver. The service does not need a second registration or a new client just because the operation is an Action.

Compare the package with the intended public name separately from checking what Terraform can invoke:

| Change | Review outcome |
| --- | --- |
| A new `example_restart_item` package exposes the intended `azurerm_example_item_restart`. | Recommend `example_item_restart` as a non-blocking Observation. Keep the public name. |
| A fix changes `Invoke` in that already shipped package. | No package naming finding. |
| The new factory advertises another Action's type instead. | Blocking registration defect. Correct `Metadata`, not the package carrying the intended name. |

Exercise `action "azurerm_example_item_restart"` in `action_test.go` and document it under `website/docs/actions/`. A trigger supported in Terraform 1.14 can use that gate. An invocation using `before_destroy`, `caller` or `on_failure` needs Terraform 1.16.

<!-- Contract Rule References -->

[IMPL-WF-004A]: ../../rules/implementation/IMPL-WF-004A.md#impl-wf-004a

<!-- Cross-Document Section Anchors -->

[impl-framework-services]: ./implementation-guide.md#impl-framework-services

<!-- IMPLEMENTATION-ACTIONS-EOF -->
