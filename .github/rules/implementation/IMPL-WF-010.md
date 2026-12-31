Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-010-EOF` as the final marker.

<a name="impl-wf-010"></a>

### IMPL-WF-010: Preserve results and errors across pages and streams
- Rule: Trace the [reader or pager][perf-memory] through the configured client to the caller. Preserve the requested scope, filters, and result limits. Process each required item once, including valid final data. Follow the actual continuation and error contract. Do not report a failed or cancelled enumeration as a successful empty or partial result.
- Rule: For a Terraform List iterator, stop when `push` returns false. Report a fatal iteration error through a diagnostic result and return. Keep API calls within the operation deadline ([IMPL-WF-007]). If the wrapper cancels its context before iteration, capture its deadline before returning and use a new context with that same deadline for deferred requests. Do not detach ordinary requests from a live operation context.
- Rule: Before recommending a memory optimization, distinguish what the client buffers from what Terraform needs to retain. Base tuning such as forced garbage collection on measurements of the affected workload, not a fixed item count.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-list-resource.md`][guide-list-resource] shows result delivery and the `Cancelled Context` exception. Compare the [List wrapper][list-wrapper] with a [deferred lookup][deferred-lookup].
  - A [generated List][generated-list] calls [ExecutePaged][execute-paged] before returning. Another [data source][paged-lookup] checks for errors as it advances. Go specifies separate contracts for [iterators][go-iterators], [byte readers][go-readers], and [blocking garbage collection][go-gc].

<!-- Contract Rule References -->

[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007

<!-- Cross-Document Section Anchors -->

[perf-memory]: ../../companions/implementation/performance-optimization.md#perf-memory

<!-- External Sources and Examples -->

[deferred-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/servicebus/resources/servicebus_queue/list.go#L80
[execute-paged]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/sdk/client/client.go#L664
[generated-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/resources/2023-07-01/resourcegroups/method_list.go#L70
[go-gc]: https://pkg.go.dev/runtime#GC
[go-iterators]: https://pkg.go.dev/iter#Seq
[go-readers]: https://pkg.go.dev/io#Reader
[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[list-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/list_resource.go#L68
[paged-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appconfiguration/resources/app_configuration_keys/data_source.go#L179

<!-- IMPL-WF-010-EOF -->
