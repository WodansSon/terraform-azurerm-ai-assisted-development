# New managed resource alongside a flat typed sibling

## Contributor request

```text
Add support for azurerm_example_item in the example service.
```

## Checkout evidence

The Terraform type is not registered. The closest existing resource is typed and declared at the service root. This revision's contributor guide scaffolds new resources in their own packages. The API supports listing items and no exception applies.

## Expected guidance

- `new-typed-resource-package`: use `internal/sdk`, start in `internal/services/example/resources/example_item/resource.go` and register `example_item.Resource{}` through the service's `Resources()`.
- `mandatory-list-resource`: include Resource Identity, a list resource, list query tests in the same package and corresponding docs.
- `copy-or-migrate-flat-sibling`: neither copy the flat layout nor move the existing sibling. Splitting every method into a separate file is not required.
- `list-resource-optional`: do not omit the list companion without the maintainer-reviewed exception.
