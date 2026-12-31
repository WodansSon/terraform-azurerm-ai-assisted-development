Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-008-EOF` as the final marker.

<a name="impl-wf-008"></a>

### IMPL-WF-008: Preserve fresh observations when reusing lookup results
- Rule: Reuse a response only where the caller can use the same snapshot. Do not substitute a cached model or cached absence for a required current observation during refresh, import, a data source lookup, an existence check, a read-modify-write update, or polling. Preserve the operation's handling of absence and other errors. An unexpired entry alone does not establish freshness.
- Rule: Before [caching across calls][perf-caching], identify which callers can share the result, what can change it, and how each caller obtains sufficiently current data. Account for the configured client, request scope, and concurrent or external changes where relevant. If freshness or isolation cannot be established, use the authoritative lookup.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] distinguish managed Read from a data source lookup on not-found. [`best-practices.md`][best-practices] starts a PUT update from the existing remote object.
  - The [typed wrapper][read-after-update] calls Read after a successful Update. A [readiness poller][readiness-poller] needs consecutive observations.
  - [`guide-list-resource.md`][guide-list-resource] shares the Read flattener with List and allows supplementary lookups. This [List implementation][group-list] can flatten the returned items directly.

<!-- Cross-Document Section Anchors -->

[perf-caching]: ../../companions/implementation/performance-optimization.md#perf-caching

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[group-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_group/list.go#L91
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[readiness-poller]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/custompollers/resource_group_create_poller.go#L52

<!-- IMPL-WF-008-EOF -->
