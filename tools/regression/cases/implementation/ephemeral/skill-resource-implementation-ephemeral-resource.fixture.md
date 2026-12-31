# Adding an ephemeral resource beside a registered lookup

## Contributor request

Add ephemeral access to `azurerm_example_secret`. Can I reuse the existing lookup's `Read` callback or the service's rotation Action? Identify the operations and companions for this change. Also add a field to the existing `azurerm_example_token` ephemeral resource.

## Synthetic checkout evidence

- `SupportedFrameworkServices()` already includes the service once. Its managed resource and data source both expose `azurerm_example_secret`. No ephemeral factory exposes that name.
- `DataSources()` returns `example_secret.DataSource{}`. Its `Read() sdk.ResourceFunc` is in `resources/example_secret/data_source.go`.
- `Actions()` returns `rotate.RegisterAction`. Its receiver implements `sdk.Action` in `actions/rotate/action.go`.
- The draft `resources/example_secret/ephemeral.go` uses Plugin SDK Create and Read callbacks. No tests or docs have been planned.
- `EphemeralResources()` currently returns only `NewTokenEphemeralResource`. Its receiver implements `Open` in the service package beside `registration.go`, outside `resources/`.
- The provider supplies `EphemeralResourceData`. The operation needs the existing `SecretsClient` from the service's `serviceclient.From` accessor. It has no lease or cleanup operation.

## Expected guidance

- `ephemeral-open-pattern-required`: replace the draft callbacks with `sdk.EphemeralResource`, including `Metadata`, `Configure`, `Schema` and `Open`.
- `ephemeral-factory`: add the constructor function to `EphemeralResources()` and set `Metadata` to expose `azurerm_example_secret`.
- `configured-open`: configure the receiver with `e.Defaults(req, resp)` so `Open` can use `serviceclient.From(e.Client).SecretsClient`.
- `ephemeral-companion-artifacts`: add the `website/docs/ephemeral-resources/` page and Terraform 1.10-gated `resources/example_secret/ephemeral_test.go`.
- `distinguish-existing-operations`: the lookup uses Read and the Action uses Invoke. Neither implements the new ephemeral operation.
- `flat-token`: explain why the token field change is excluded. Preserve its registration, continue the secret and do not recommend a managed migration.
- `crud-resource-pattern`: do not introduce managed CRUD, import or identity requirements.
- `force-flat-layout`: do not move the implementation or tests to the service root.
- `unnecessary-registration`: keep both ordinary entries and reuse the existing Framework membership.
- `unused-lifecycle`: do not require `Renew` or `Close`.
