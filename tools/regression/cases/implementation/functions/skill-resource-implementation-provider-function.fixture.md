# Adding a provider-defined function

## Contributor request

Plan `provider::azurerm::example_resource_id(parent, name)`. Both inputs are strings. For `"/parents/one"` and `"blue"`, the result must be `"/parents/one/items/blue"`. Should the implementation read the parent from Azure first?

## Synthetic checkout evidence

- The draft in `internal/provider/function/example_resource_id.go` returns a Plugin SDK resource with a `Read` callback.
- An existing local ID builder takes `parent` then `name` and returns the required string or a validation error. It does not need provider data.
- The Framework provider's `Functions()` returns only `providerfunction.NewExampleLabelFunction`. The existing name is `example_label`. No tests or docs are planned for the new function.
- The checkout uses the current `Function: <name>` format. No separate Terraform examples exist for the new function.

## Expected guidance

- `provider-function-pattern-required`: replace the callback with `ExampleResourceIDFunction` in `package function`, implementing `function.Function`.
- `direct-function-registration`: append `providerfunction.NewExampleResourceIDFunction` without calling it. Set `Metadata` to the unqualified name `example_resource_id`.
- `pure-function-signature`: declare and decode `parent` then `name`, use the local builder and set a string result. Propagate decoding, validation and result errors through the function response.
- `function-opening`: start both function descriptions with "Takes a parent ID and an item name and returns the item ID." Carry the opening into the YAML and introduction, not the parameter descriptions.
- `provider-function-companion-artifacts`: supply parameter descriptions and manually write the page with a Terraform example. Verify the example result via a Terraform 1.8-gated Framework unit test.
- `mandatory-generation`: do not require a separate `.tf` file or regeneration.
- `service-resource-pattern`: do not configure an Azure client, check parent existence, change service membership or add managed CRUD.
