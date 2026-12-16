---
applyTo: "internal/**/*.go"
description: Performance optimization patterns and efficiency guidelines for the Terraform AzureRM provider including Azure API optimization, resource management, and scalability considerations.
---

# Performance Optimization Guide

This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md). The contract takes precedence over these examples.

When selected, read this guide to EOF and verify `PERFORMANCE-OPTIMIZATION-EOF` as the final marker. Stop if either check fails.

Performance optimization patterns and efficiency guidelines for the Terraform AzureRM provider including Azure API optimization, resource management, and scalability considerations.


<a id="⚡-azure-api-efficiency-patterns"></a>

## ⚡ Azure API Efficiency Patterns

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

<a id="🔄-resource-management-optimization"></a>

## 🔄 Resource Management Optimization

### Efficient State Management

```go
// Minimize state reads and writes
func (r ServiceResource) Read() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 5 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            // Single API call for all resource data
            resp, err := client.Get(ctx, id)
            if err != nil {
                if response.WasNotFound(resp.HttpResponse) {
                    return metadata.MarkAsGone(id)
                }
                return fmt.Errorf("retrieving %s: %+v", id, err)
            }

            // Batch state updates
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

```go
// Implement intelligent caching
type CachedClient struct {
    client azure.Client
    cache  map[string]CacheEntry
    mutex  sync.RWMutex
    ttl    time.Duration
}

type CacheEntry struct {
    Data      interface{}
    ExpiresAt time.Time
}

func (c *CachedClient) GetWithCache(ctx context.Context, id string) (interface{}, error) {
    c.mutex.RLock()
    if entry, exists := c.cache[id]; exists && time.Now().Before(entry.ExpiresAt) {
        c.mutex.RUnlock()
        return entry.Data, nil
    }
    c.mutex.RUnlock()

    // Cache miss - fetch from Azure
    data, err := c.client.Get(ctx, id)
    if err != nil {
        return nil, err
    }

    // Update cache
    c.mutex.Lock()
    c.cache[id] = CacheEntry{
        Data:      data,
        ExpiresAt: time.Now().Add(c.ttl),
    }
    c.mutex.Unlock()

    return data, nil
}
```

<a id="📊-monitoring--observability-patterns"></a>

## 📊 Monitoring & Observability Patterns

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

<a id="🚀-scalability-patterns"></a>

## 🚀 Scalability Patterns

### Resource Dependency Optimization

```go
// Optimize resource creation order
func optimizeResourceCreation(resources []Resource) []Resource {
    // Topological sort based on dependencies
    graph := buildDependencyGraph(resources)
    return topologicalSort(graph)
}

// Parallel resource creation where possible
func createResourcesInParallel(ctx context.Context, resources []Resource) error {
    dependencyLevels := groupByDependencyLevel(resources)

    for _, level := range dependencyLevels {
        // Create resources at same dependency level in parallel
        if err := processLevelInParallel(ctx, level); err != nil {
            return err
        }
    }

    return nil
}
```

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

```go
// Stream processing for large datasets
func processLargeDataset(ctx context.Context, dataSource DataSource) error {
    reader := dataSource.NewReader()
    defer reader.Close()

    // Process in streaming fashion
    for {
        batch, err := reader.ReadBatch(1000) // Read in batches
        if err == io.EOF {
            break
        }
        if err != nil {
            return fmt.Errorf("reading batch: %+v", err)
        }

        if err := processBatch(ctx, batch); err != nil {
            return fmt.Errorf("processing batch: %+v", err)
        }

        // Force garbage collection periodically
        if reader.Position()%10000 == 0 {
            runtime.GC()
        }
    }

    return nil
}
```
---

<!-- PERFORMANCE-OPTIMIZATION-EOF -->
