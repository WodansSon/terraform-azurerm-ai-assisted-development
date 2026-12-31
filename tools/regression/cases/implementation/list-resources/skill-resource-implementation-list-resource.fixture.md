# New managed resource alongside a flat typed sibling

## Contributor request

```text
Add support for azurerm_example_item in the example service.
```

## Checkout evidence

The Terraform type is not registered. The closest existing resource is typed and declared at the service root. This revision's contributor guide scaffolds new resources in their own packages. The API supports listing items and no exception applies. Only `SupportedTypedServices()` includes this service. Its registration has no Framework hooks.

The managed resource supports Create, Read, Update and Delete. Create and Update map populated targets to the same ordered request entries. A missing target list on Create uses the service default; removal on Update requires an explicit empty array. Only Create maps an immutable seed. Read and List populate the same resource state, but only Read checks for a missing object. The typed plan hook delegates a multi-field check to an extracted helper. A separate field validator is a simple composition of SDK helpers.

## Expected guidance

- `new-typed-resource-package`: use `internal/sdk`, declare `Resource` in `internal/services/example/resources/example_item/resource.go` and register `example_item.Resource{}` through the service's `Resources()`.
- `typed-parent-declarations`: declare the resource-owned state models before `ModelObject()` in `r_models.go`. Put `Arguments()` and `Attributes()` in `r_schema.go` and the four lifecycle methods in `r_create.go`, `r_read.go`, `r_update.go` and `r_delete.go` respectively, from the start.
- `mandatory-list-resource`: include Resource Identity, a list resource, list query tests in the same package and corresponding docs. Add the first Framework registration alongside the typed one and bind the List name and schemas to the typed parent.
- `shared-mappings`: both writers call one target expander in `r_expand.go`; Read and List call one state mapper in `r_flatten.go`. Keep the seed helper in `r_create.go` and the lookup check in `r_read.go`.
- `plan-hook-owner`: keep the typed method in `r_schema.go` and its extracted check in `r_customizediff.go`.
- `over-sharing`: do not make Update omit a reset, send an empty list by default on Create, or move the field validator out of the schema.
- `copy-or-migrate-flat-sibling`: neither copy the flat layout nor move the existing sibling.
- `list-resource-optional`: do not omit the list companion without the maintainer-reviewed exception.
