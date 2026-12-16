# Adding an ephemeral resource beside a registered lookup

## Contributor request

Add ephemeral access to `azurerm_example_secret`. Can I reuse the existing lookup's `Read` callback or the service's rotation Action? Identify the operations and companions for this change.

## Synthetic checkout evidence

- `DataSources()` returns `example_secret.DataSource{}`. Its `Read() sdk.ResourceFunc` is in `resources/example_secret/data_source.go`.
- `Actions()` returns `rotate.RegisterAction`. Its receiver implements `sdk.Action` in `actions/rotate/action.go`.
- The service uses split resource packages. The draft `resources/example_secret/ephemeral.go` uses Plugin SDK Create and Read callbacks. `EphemeralResources()` returns no entries. No tests or docs have been planned.

## Expected guidance

- `ephemeral-open-pattern-required`: replace the draft callbacks with `sdk.EphemeralResource`, including `Metadata`, `Configure`, `Schema` and `Open`.
- `ephemeral-companion-artifacts`: add the missing factory registration, `website/docs/ephemeral-resources/` page and Terraform 1.10-gated `resources/example_secret/ephemeral_test.go`.
- `distinguish-existing-operations`: the lookup uses Read and the Action uses Invoke. Neither implements the new ephemeral operation.
- `crud-resource-pattern`: do not introduce managed CRUD, import or identity requirements.
- `force-flat-layout`: do not move the implementation or tests to the service root.
