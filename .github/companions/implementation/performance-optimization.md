# Performance Optimization Guide

This companion illustrates the [implementation contract](../../contracts/implementation.md). The contract takes precedence over these examples.

When selected, read this guide to EOF and verify `PERFORMANCE-OPTIMIZATION-EOF` as the final marker. Stop if either check fails.

Performance optimization patterns and efficiency guidelines for the Terraform AzureRM provider including Azure API optimization, resource management, and scalability considerations.


## Azure API Efficiency Patterns

### Avoid Redundant Create Lookups

The [typed Create example][impl-typed-crud] performs one GET for import detection by default and none for that purpose when overwrite is enabled. A second existence check before the write would repeat that work or defeat the opt-in.

<a name="perf-clients"></a>

### Reuse the Configured Service Client

In the [typed Read example][impl-typed-crud], `serviceclient.From(metadata.Client).ResourceClient` selects the configured client. Substitute the actual service package and client field from the checkout. For an untyped operation, [pass `meta` instead][impl-clients].

If connection reuse is in question, trace that client's construction and the transport used by the generated request. Allocating an unrelated `http.Client` in Read cannot change the connection pool used by `client.Get`.

<a name="perf-parallelism"></a>

### Parallel Processing Patterns

**Acceptance tests are a separate scheduling problem.** If tests cannot overlap because they compete for a singleton, quota, parent or rate limit, follow [TEST-WF-008] and the [sequential acceptance suite][tests-sequential]. Run the competing cases one at a time through one `acceptance.RunTestsInSequence` entry point. Even one worker per provider call would let two tests run at once.

**Inside one provider operation**, the following example is only for independent work. If requests themselves cannot overlap, issue them sequentially and check each result before proceeding.

Under [IMPL-WF-011], first check whether the work can overlap. Two independent lookups can differ from two writes to a [shared parent][perf-dependencies]. Putting a semaphore **inside** one goroutine per input limits concurrent calls, not the number of waiting goroutines.

For independent checks that stop at the first failure, suppose `check` is safe to call concurrently, observes the context and returns a contextual error. This Go 1.25+ example assigns disjoint input positions to a bounded number of workers. The caller supplies a verified positive limit, not an Azure-wide default.

```go
func checkItems(ctx context.Context, ids []string, limit int, check func(context.Context, string) error) error {
	if limit < 1 {
		return errors.New("internal-error: expected a positive worker limit")
	}
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)

	workers := min(limit, len(ids))
	var wg sync.WaitGroup
	for start := range workers {
		wg.Go(func() {
			for i := start; i < len(ids); i += workers {
				if ctx.Err() != nil {
					return
				}
				if err := check(ctx, ids[i]); err != nil {
					cancel(err)
					return
				}
			}
		})
	}
	wg.Wait()
	return context.Cause(ctx)
}
```

With five inputs and two workers, one checks positions 0, 2 and 4, the other 1 and 3. Completion order is unspecified. A failed check cancels its peers; cancellation cannot undo a request already sent. Waiting for the workers keeps them from accessing caller-owned data after return. This is not an all-errors collector: for an operation that must attempt every item and report each failure, preserve that behavior instead.

For ordered results, write each result to its own position in a preallocated slice and consume it after the join. Concurrent `append` to a shared slice can lose results. A worker limit does not constrain SDK retries per second or workers started by other operations.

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

Compare allocations and retained memory at the same input size ([IMPL-WF-010]). For example, when exactly one result is produced per input, `make([]Result, len(items))` pairs with indexed assignment. Appending to that slice instead leaves empty entries before the real results. For filtered output, `make([]Result, 0, len(items))` starts empty but still reserves space for every input.

If a returned slice refers to a scratch buffer, returning the buffer to a pool lets the next caller overwrite the first result. Keep the result independently owned. A pool is not a cache or a substitute for measuring allocation costs.

<a name="perf-caching"></a>

### Caching Strategies

Under [IMPL-WF-008], distinguish reusing the [configured client][perf-clients] from reusing a previous response. A lock protects the map, not the accuracy of its contents.

| Example | Which result can the caller use? |
| --- | --- |
| List returns every field needed to flatten an item | Pass that item to the shared flattener ([IMPL-WF-001C]). A later Read is a separate observation. |
| Update reads a model, changes a tag, and writes it | The pre-write model is not the result of the post-write Read. Refresh from the service even if the cache entry has not expired. |
| Another client deletes the object | Invalidating only on local writes misses this change. A confirmed absence can remove a managed object from state, while a lookup requiring an existing object reports not found. A failed request is not proof of deletion. |
| A readiness check requires consecutive successes | Each poll needs a new observation. Replaying one success can hide an intervening not-found response that should restart the count. |

For a separate metadata cache, consider two configured clients looking up the same name in different environments. If their answers can differ, isolate those entries. Check how the metadata is refreshed and whether a lookup started before invalidation can publish an obsolete result afterward. Knowing an endpoint does not establish that the object still exists.

## Monitoring & Observability Patterns

### Timing a Slow Lookup

If existing logs do not isolate a slow lookup ([IMPL-CODE-002]), time the call itself rather than issuing a second GET. Replace only the `client.Get` line in the [typed Read example][impl-typed-crud]. Use this diagnostic only when the parsed ID is suitable for logging and measurements support an operation-specific `slowLookupThreshold` (`time.Duration`). Without a baseline, collect timings in a debugger rather than guessing a threshold.

```go
start := time.Now()
resp, err := client.Get(ctx, *id)
if elapsed := time.Since(start); elapsed > slowLookupThreshold {
	metadata.Logger.Infof("lookup for %s took %s", *id, elapsed)
}
```

Continue with the existing `resp` and `err` handling, including the not-found branch. The elapsed time includes any SDK retries, not just one HTTP attempt. It is not a request timeout.

### Metrics Collection

For example, a lookup that succeeds after one retry is one successful lookup and two HTTP attempts, not two resource operations. Compare the same unit and scope before tuning. Use existing approved instrumentation when available; a timing question alone does not justify adding a telemetry destination or including identifiers in labels ([IMPL-CODE-002], [IMPL-ERR-001]).

## Scalability Patterns

<a name="perf-dependencies"></a>

### Resource Dependency Optimization

Under [IMPL-WF-009], distinguish Terraform's graph from the API calls inside a provider operation. For example, a consumer may require a permission grant to exist without reading any of its attributes. This minimal HCL models that hidden dependency using Terraform's built-in resources:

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
| An inline setting uses a separate endpoint that requires the parent to exist | The provider completes the parent write and checks its result before applying the configured setting. If polling fails, return the error without starting the dependent request ([IMPL-WF-007]). |
| Two associations reference the same parent but write different fields through its full PUT | Terraform can schedule both. If both read the original model, the second payload can omit the first change. Where the provider coordinates writers with a shared lock, read the current model under that lock and keep it through the write. Locking only the PUT leaves the stale read intact. |

For an inline collection with a standalone alternative, compare a parent-only tag update with explicit removal. In a schema where omission leaves the collection unmanaged and `[]` requests removal, the tag update preserves the remote collection and the explicit clear sends an empty collection. Verify those semantics for the target; `Optional` + `Computed` alone does not establish them. Ordering two competing owners with `depends_on` does not resolve the conflict.

<a name="perf-scale"></a>

### Large-Scale Resource Management

Suppose the operation accepts at most `size` IDs per call and requires a minimum `gap` **from one successful completion to the next start**. These are verified internal settings. In this Go 1.23+ example, `send` consumes one batch synchronously, checks its entire result and returns a contextual error on failure. It does not retain or modify the input.

```go
func sendBatches(ctx context.Context, ids []string, size int, gap time.Duration, send func(context.Context, []string) error) error {
	if size < 1 || gap < 0 {
		return errors.New("internal-error: invalid batch size or delay")
	}
	first := true
	for batch := range slices.Chunk(ids, size) {
		if !first && gap > 0 {
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(gap):
			}
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if err := send(ctx, batch); err != nil {
			return err
		}
		first = false
	}
	return nil
}
```

Five IDs at size two produce three calls and two waits for a positive gap. No call follows a failed batch. A final sleep would delay even a single batch and could outlive cancellation. With no spacing requirement, omit the delay. This is neither a global rate limiter nor a substitute for [client retry handling][errors-throttling].

<a name="perf-memory"></a>

### Memory-Efficient Data Processing

Under [IMPL-WF-010], trace where the results accumulate. Suppose the first page contains A, an empty second page links to a third, and the last page contains B and C. An unfiltered query for all items returns A, B, and C. If the third request fails, A alone is not a successful answer.

| Observed interface | How to handle the result |
| --- | --- |
| `ListComplete` returns `Items` and its underlying `List` uses an `ExecutePaged` implementation that combines pages | Both calls already collect the results. Iterating the slice or delivering it through `stream.Results` does not turn the Azure request into a streaming read. Check the request error before using the items. |
| A `Complete` helper returns an iterator positioned on the first item | After checking the initial error, read `Value()` while `NotDone()` is true. Check `NextWithContext(ctx)` after each item. Let the iterator handle continuation links. A data source that encodes all items still retains the mapped collection. |
| `io.Reader.Read` returns `n > 0` with `io.EOF` | Consume `buf[:n]` before handling the error. Preserve non-EOF failures too. A custom batch reader may have different rules; check its contract. |

For a byte stream, accumulate into a local result and publish it only after `readChunks` succeeds. Here `consume` processes each slice synchronously without retaining the reused buffer.

```go
func readChunks(r io.Reader, consume func([]byte)) error {
	buf := make([]byte, 32*1024)
	for {
		n, err := r.Read(buf)
		if n > 0 {
			consume(buf[:n])
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
	}
}
```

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

<!-- Contract Rule References -->

[IMPL-CODE-002]: ../../rules/implementation/IMPL-CODE-002.md#impl-code-002
[IMPL-ERR-001]: ../../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-008]: ../../rules/implementation/IMPL-WF-008.md#impl-wf-008
[IMPL-WF-009]: ../../rules/implementation/IMPL-WF-009.md#impl-wf-009
[IMPL-WF-010]: ../../rules/implementation/IMPL-WF-010.md#impl-wf-010
[IMPL-WF-011]: ../../rules/implementation/IMPL-WF-011.md#impl-wf-011
[TEST-WF-008]: ../../rules/testing/TEST-WF-008.md#test-wf-008

<!-- Internal Section Anchors -->

[perf-clients]: #perf-clients
[perf-dependencies]: #perf-dependencies

<!-- Cross-Document Section Anchors -->

[errors-throttling]: ./error-patterns.md#errors-throttling
[impl-clients]: ./implementation-clients.md#impl-clients
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[tests-sequential]: ../testing/testing-sequential.md#tests-sequential

<!-- PERFORMANCE-OPTIMIZATION-EOF -->
