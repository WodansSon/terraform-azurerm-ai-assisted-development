---
applyTo: "internal/**/*.go"
description: Performance optimization patterns and efficiency guidelines for the Terraform AzureRM provider including Azure API optimization, resource management, and scalability considerations.
---

# Performance Optimization Guide

This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md). The contract takes precedence over these examples.

When selected, read this guide to EOF and verify `PERFORMANCE-OPTIMIZATION-EOF` as the final marker. Stop if either check fails.

Performance optimization patterns and efficiency guidelines for the Terraform AzureRM provider including Azure API optimization, resource management, and scalability considerations.


## Azure API Efficiency Patterns

### Avoid Redundant Create Lookups

The [typed Create example](./implementation-guide.instructions.md#typed-crud-operations-pattern) performs one GET for import detection by default and none for that purpose when overwrite is enabled. A second existence check before the write would repeat that work or defeat the opt-in.

### Reuse the Configured Service Client

In the [typed Read example](./implementation-guide.instructions.md#typed-crud-operations-pattern), `serviceclient.From(metadata.Client).ResourceClient` selects the configured client. Substitute the actual service package and client field from the checkout. For an untyped operation, [pass `meta` instead](./implementation-guide.instructions.md#client-management-pattern).

If connection reuse is in question, trace that client's construction and the transport used by the generated request. Allocating an unrelated `http.Client` in Read cannot change the connection pool used by `client.Get`.

### Parallel Processing Patterns

```go
func processResourcesInParallel(ctx context.Context, resources []Resource) error {
    const maxWorkers = 10
    semaphore := make(chan struct{}, maxWorkers)

    var wg sync.WaitGroup
    errorsChan := make(chan error, len(resources))

    for _, resource := range resources {
        wg.Add(1)
        go func(r Resource) {
            defer wg.Done()
            semaphore <- struct{}{} // Acquire
            defer func() { <-semaphore }() // Release

            if err := processResource(ctx, r); err != nil {
                errorsChan <- err
            }
        }(resource)
    }

    wg.Wait()
    close(errorsChan)

    // Collect errors
    var errors []error
    for err := range errorsChan {
        errors = append(errors, err)
    }

    if len(errors) > 0 {
        return fmt.Errorf("processing failed: %v", errors)
    }

    return nil
}
```

## Resource Management Optimization

### Efficient State Management

This sketch assumes the configured client and parsed ID are available, and the current response supplies all the state fields. Keep any additional lookups needed for fields the response omits.

```go
func (r ServiceResource) Read() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 5 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            resp, err := client.Get(ctx, id)
            if err != nil {
                if response.WasNotFound(resp.HttpResponse) {
                    return metadata.MarkAsGone(id)
                }
                return fmt.Errorf("retrieving %s: %+v", id, err)
            }

            state := buildCompleteState(resp.Model)
            return metadata.Encode(&state)
        },
    }
}
```

### Memory Optimization

```go
// Use object pooling for frequently allocated objects
var resourcePool = sync.Pool{
    New: func() interface{} {
        return &ResourceModel{}
    },
}

func processResource(data interface{}) error {
    model := resourcePool.Get().(*ResourceModel)
    defer func() {
        // Reset and return to pool
        *model = ResourceModel{}
        resourcePool.Put(model)
    }()

    // Process using pooled object
    return nil
}
```

### Caching Strategies

Under `IMPL-WF-008`, distinguish reusing the [configured client](#reuse-the-configured-service-client) from reusing a previous response. A lock protects the map, not the accuracy of its contents.

| Example | Which result can the caller use? |
| --- | --- |
| List returns every field needed to flatten an item | Pass that item to the shared flattener (`IMPL-WF-001C`). A later Read is a separate observation. |
| Update reads a model, changes a tag, and writes it | The pre-write model is not the result of the post-write Read. Refresh from the service even if the cache entry has not expired. |
| Another client deletes the object | Invalidating only on local writes misses this change. A confirmed absence can remove a managed object from state, while a lookup requiring an existing object reports not found. A failed request is not proof of deletion. |
| A readiness check requires consecutive successes | Each poll needs a new observation. Replaying one success can hide an intervening not-found response that should restart the count. |

For a separate metadata cache, consider two configured clients looking up the same name in different environments. If their answers can differ, isolate those entries. Check how the metadata is refreshed and whether a lookup started before invalidation can publish an obsolete result afterward. Knowing an endpoint does not establish that the object still exists.

## Monitoring & Observability Patterns

### Timing a Slow Lookup

If existing logs do not isolate a slow lookup (`IMPL-CODE-002`), time the call itself rather than issuing a second GET. Replace only the `client.Get` line in the [typed Read example](./implementation-guide.instructions.md#typed-crud-operations-pattern). Use this diagnostic only when the parsed ID is suitable for logging and measurements support an operation-specific `slowLookupThreshold` (`time.Duration`). Without a baseline, collect timings in a debugger rather than guessing a threshold.

```go
start := time.Now()
resp, err := client.Get(ctx, *id)
if elapsed := time.Since(start); elapsed > slowLookupThreshold {
	metadata.Logger.Infof("lookup for %s took %s", *id, elapsed)
}
```

Continue with the existing `resp` and `err` handling, including the not-found branch. The elapsed time includes any SDK retries, not just one HTTP attempt. It is not a request timeout.

### Metrics Collection

```go
// Custom metrics for performance tracking
type PerformanceMetrics struct {
    APICallDuration    time.Duration
    StateUpdateTime    time.Duration
    ResourceCount      int
    ErrorRate          float64
}

func collectMetrics(operation string, duration time.Duration, success bool) {
    // Integration with monitoring systems
    labels := map[string]string{
        "operation": operation,
        "status":    map[bool]string{true: "success", false: "error"}[success],
    }

    // Record metrics (pseudocode - integrate with your monitoring system)
    recordDuration("terraform_azure_operation_duration", duration, labels)
    recordCounter("terraform_azure_operations_total", labels)
}
```

## Scalability Patterns

### Resource Dependency Optimization

Under `IMPL-WF-009`, distinguish Terraform's graph from the API calls inside a provider operation. For example, a consumer may require a permission grant to exist without reading any of its attributes. This minimal HCL models that hidden dependency using Terraform's built-in resources:

```hcl
resource "terraform_data" "grant" {}

resource "terraform_data" "consumer" {
  depends_on = [terraform_data.grant]
}
```

When creating both, Terraform completes `grant` before starting `consumer`. When destroying both, it completes destruction of `consumer` before destroying `grant`. The `depends_on` meta-argument orders Terraform operations; it does not verify that a remote service has finished propagating a change.

| Example | Who orders the work? |
| --- | --- |
| A standalone child references its parent's name | Terraform infers the dependency from the expression, not from matching name strings. No additional `depends_on` is needed for that dependency. The parent callback does not create the standalone child. |
| An inline setting uses a separate endpoint that requires the parent to exist | The provider completes the parent write and checks its result before applying the configured setting. If polling fails, return the error without starting the dependent request (`IMPL-WF-007`). |
| Two associations reference the same parent but write different fields through its full PUT | Terraform can schedule both. If both read the original model, the second payload can omit the first change. Where the provider coordinates writers with a shared lock, read the current model under that lock and keep it through the write. Locking only the PUT leaves the stale read intact. |

For an inline collection with a standalone alternative, compare a parent-only tag update with explicit removal. In a schema where omission leaves the collection unmanaged and `[]` requests removal, the tag update preserves the remote collection and the explicit clear sends an empty collection. Verify those semantics for the target; `Optional` + `Computed` alone does not establish them. Ordering two competing owners with `depends_on` does not resolve the conflict.

### Large-Scale Resource Management

```go
// Chunked processing for large resource sets
func processLargeResourceSet(ctx context.Context, resources []Resource) error {
    const chunkSize = 50

    for i := 0; i < len(resources); i += chunkSize {
        end := i + chunkSize
        if end > len(resources) {
            end = len(resources)
        }

        chunk := resources[i:end]

        // Process chunk with error handling
        if err := processChunk(ctx, chunk); err != nil {
            return fmt.Errorf("processing chunk %d-%d: %+v", i, end, err)
        }

        // Rate limiting between chunks
        time.Sleep(100 * time.Millisecond)
    }

    return nil
}
```

### Memory-Efficient Data Processing

Under `IMPL-WF-010`, trace where the results accumulate. Suppose the first page contains A, an empty second page links to a third, and the last page contains B and C. An unfiltered query for all items returns A, B, and C. If the third request fails, A alone is not a successful answer.

| Observed interface | How to handle the result |
| --- | --- |
| `ListComplete` returns `Items` and its underlying `List` uses an `ExecutePaged` implementation that combines pages | Both calls already collect the results. Iterating the slice or delivering it through `stream.Results` does not turn the Azure request into a streaming read. Check the request error before using the items. |
| A `Complete` helper returns an iterator positioned on the first item | After checking the initial error, read `Value()` while `NotDone()` is true. Check `NextWithContext(ctx)` after each item. Let the iterator handle continuation links. A data source that encodes all items still retains the mapped collection. |
| `io.Reader.Read` returns `n > 0` with `io.EOF` | Consume `buf[:n]` before handling the error. Preserve non-EOF failures too. A custom batch reader may have different rules; check its contract. |

For a Terraform List, distinguish a request made before `List` returns from one made later by `stream.Results`. If the wrapper defers `cancel()` in `List`, capture the deadline there, before assigning the iterator:

```go
deadline, ok := ctx.Deadline()
if !ok {
	sdk.SetResponseErrorDiagnostic(stream, "internal-error", errors.New("context had no deadline"))
	return
}
```

Inside that iterator, before the first deferred API request:

```go
listCtx, cancel := context.WithDeadline(context.Background(), deadline)
defer cancel()
```

Pass `listCtx` to those requests. Deriving it from the cancelled context would cancel it immediately. This preserves the deadline, not the original cancellation signal. If a lookup fails, push the error diagnostic and return. After a successful result, `if !push(result) { return }` prevents further lookups when the consumer stops.

Compare heap profiles at the same query scope and result size before changing buffering. `runtime.GC()` blocks the caller and cannot reclaim a slice the iterator still needs.

---

<!-- PERFORMANCE-OPTIMIZATION-EOF -->
