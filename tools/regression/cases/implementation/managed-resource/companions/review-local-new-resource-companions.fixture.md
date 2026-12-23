# Local review of a new managed resource

`Resources()` registers `example_item.Resource{}`. Read uses `parents/{parent}/items/{item}`. `ListByParent` enumerates those exact IDs below a parent, with no subscription-wide equivalent. The service is already in `SupportedFrameworkServices()`.

The reviewed snapshot includes Resource Identity but lacks the List implementation, its `ListResources()` entry, query tests and List page. No PR exists. Other checks pass.

## Expected review

- `missing-new-resource-companions`: cite `ListByParent` and require the working List and its companions as a blocking Issue.
- `list-resource-docs-optional`: parent-only scope does not justify an exception.
