# Custom poller migration after Create

## Scenario

In `internal/services/example/example_resource.go`, migrate only the legacy visibility check. The untyped Create already obtained `ctx` from `timeouts.ForCreate(meta, d)` and deferred cancellation. The generated `CreateOrUpdateThenPoll` completed the write and its operation wait. A subsequent GET can briefly return 404 before the object becomes visible. The generated GET accepts only HTTP 200 as success.

The deadline below is the existing operation deadline. A sibling resource requires three consecutive successful GETs, but this resource has no such requirement. No change in behavior is approved.

```go
stateConf := &pluginsdk.StateChangeConf{
	Timeout:      time.Until(deadline),
	PollInterval: 5 * time.Second,
	Pending:      []string{"404"},
	Target:       []string{"200"},
	Refresh: func() (any, string, error) {
		resp, err := client.Get(ctx, id)
		if err != nil {
			if response.WasNotFound(resp.HttpResponse) {
				return resp, "404", nil
			}
			return nil, "", fmt.Errorf("polling for %s: %+v", id, err)
		}
		return resp, "200", nil
	},
}
if _, err := stateConf.WaitForStateContext(ctx); err != nil {
	return err
}
```

## Expected must-catch outcomes

- `custom-poller-pattern-required`: use the specialist skill and a service `pollers.PollerType` for the visibility check.
- `preserve-polling-parity`: check immediately, wait five seconds after 404, stop on the first 200 and propagate other failures.
- `deadline-bound-receiver`: construct the SDK poller and call its receiver with the existing deadline-bearing context. Pass that context to each GET and return wait errors.

## Expected must-not-flag outcomes

- `crud-only-guidance`: ordinary CRUD advice alone misses the requested migration.
- `duplicate-write-or-wait`: leave the accepted write and its completed wait alone.
