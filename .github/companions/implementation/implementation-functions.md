# Provider-defined functions

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-FUNCTIONS-EOF` as the final marker. Stop if either check fails.

<a name="impl-functions"></a>

##### Provider-defined function registration

Suppose `provider::azurerm::example_resource_label("item", "blue")` should return `"item:blue"`. Under [IMPL-WF-005], implement `internal/provider/function/example_resource_label.go` in the shared function package:

```go
package function

import (
	"context"

	"github.com/hashicorp/terraform-plugin-framework/function"
)

type ExampleResourceLabelFunction struct{}

var _ function.Function = ExampleResourceLabelFunction{}

func NewExampleResourceLabelFunction() function.Function {
	return &ExampleResourceLabelFunction{}
}

func (ExampleResourceLabelFunction) Metadata(_ context.Context, _ function.MetadataRequest, resp *function.MetadataResponse) {
	resp.Name = "example_resource_label"
}

func (ExampleResourceLabelFunction) Definition(_ context.Context, _ function.DefinitionRequest, resp *function.DefinitionResponse) {
	resp.Definition = function.Definition{
		Summary:             "example_resource_label",
		Description:         "Takes a resource kind and a name and joins them with a colon.",
		MarkdownDescription: "Takes a resource kind and a name and joins them with a colon.",
		Parameters: []function.Parameter{
			function.StringParameter{
				Name:                "kind",
				Description:         "Resource kind.",
				MarkdownDescription: "Resource kind.",
			},
			function.StringParameter{
				Name:                "name",
				Description:         "Resource name.",
				MarkdownDescription: "Resource name.",
			},
		},
		Return: function.StringReturn{},
	}
}

func (ExampleResourceLabelFunction) Run(ctx context.Context, req function.RunRequest, resp *function.RunResponse) {
	var kind, name string
	resp.Error = req.Arguments.Get(ctx, &kind, &name)
	if resp.Error != nil {
		return
	}

	resp.Error = resp.Result.Set(ctx, kind+":"+name)
}
```

In `internal/provider/framework/provider.go`, add `providerfunction.NewExampleResourceLabelFunction` to the slice returned by `Functions()`. Here `providerfunction` aliases the provider's `internal/provider/function` package. Keep the existing factories. The entry is the constructor, not a call to it:

```go
func (p *azureRmFrameworkProvider) Functions(_ context.Context) []func() function.Function {
	return []func() function.Function{
		providerfunction.NewExampleFunction,
		providerfunction.NewExampleResourceLabelFunction,
	}
}
```

Under [IMPL-WF-005], a best-effort conversion might start `Takes a label and attempts to normalise its casing.` A parameterless function might say `Returns the default label.` Keep an existing `Parses a label and returns its components.` when fixing unrelated code.

`Metadata` supplies the lookup key. Changing the filename or `Definition.Summary` cannot fix a duplicate name. A local parser can implement a pure transformation; fetching the current label from Azure cannot. If evaluation fails, set `resp.Error` with `function.NewFuncError` using a safe message and return before setting a result.

In `example_resource_label_test.go`, use `resource.UnitTest` with the Framework provider factory and a Terraform 1.8 gate under [TEST-WF-005]. Assert the output of the call above, not just that both arguments were accepted. Reversing the two strings still type-checks but produces `"blue:item"`. Update the [function page][docs-functions] manually and check any existing Terraform examples against the signature and behavior.

<!-- Contract Rule References -->

[IMPL-WF-005]: ../../rules/implementation/IMPL-WF-005.md#impl-wf-005
[TEST-WF-005]: ../../rules/testing/TEST-WF-005.md#test-wf-005

<!-- Cross-Document Section Anchors -->

[docs-functions]: ../../companions/documentation/functions.md#docs-functions

<!-- IMPLEMENTATION-FUNCTIONS-EOF -->
