Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-011-EOF` as the final marker.

<a name="impl-wf-011"></a>

### IMPL-WF-011: Preserve operation behavior when scheduling work
- Rule: This rule covers work inside a provider operation. For competing acceptance tests use [TEST-WF-008] in the [testing contract][TEST-WF-008]. A worker limit cannot serialize separate tests.
- Rule: Before introducing [parallel work][perf-parallelism] or [batching][perf-scale], establish independence under [IMPL-WF-009], client and result ownership, required ordering and the caller's failure policy. Preserve required results and errors. Do not turn an all-items operation into a first-error operation or publish partial success on failure.
- Rule: Trace admission, in-flight work, waits and return under [IMPL-WF-007]. Stop starting requests on observed cancellation, propagate the operation context, join started workers before returning and preserve the triggering failure. Do not let cancelled or unfinished work appear successful.
- Rule: Distinguish worker count, simultaneous requests, request rate and Terraform graph parallelism. Verify what a limit actually bounds. Base limits and delays on the target operation, not sample constants. A delay required only between batches must not extend the final batch.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider's [registration loop][registration-loop] waits and collects failures. That is not a universal scheduling policy. Compare [Go cancellation][go-cancellation], [worker completion][go-wait-group] and [Terraform graph traversal][graph-traversal].

<!-- Contract Rule References -->

[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007
[IMPL-WF-009]: ./IMPL-WF-009.md#impl-wf-009
[TEST-WF-008]: ../../contracts/testing.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[perf-parallelism]: ../../companions/implementation/performance-optimization.md#perf-parallelism
[perf-scale]: ../../companions/implementation/performance-optimization.md#perf-scale

<!-- External Sources and Examples -->

[go-cancellation]: https://pkg.go.dev/context#WithCancelCause
[go-wait-group]: https://pkg.go.dev/sync#WaitGroup
[graph-traversal]: https://developer.hashicorp.com/terraform/internals/graph#walking-the-graph
[registration-loop]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/resourceproviders/registration.go#L57

<!-- IMPL-WF-011-EOF -->
