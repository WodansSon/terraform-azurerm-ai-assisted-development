# Managed operation deadlines

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-DEADLINES-EOF` as the final marker. Stop if either check fails.

<a name="impl-untyped-create-timeout"></a>

### Following the untyped Create deadline

The [maintenance example][impl-untyped-resource] declares a 30-minute Create default and calls `timeouts.ForCreate(meta, d)` once under [IMPL-WF-007B]. The initial GET and the write use that context. If the callback delegates a readiness check, it passes `ctx` to the helper rather than calling `ForCreate` again.

Suppose Create and Update both default to 30 minutes. Set distinct overrides to trace which timeout reaches each call:

```hcl
timeouts {
  create = "45m"
  update = "9m"
  read   = "2m"
}
```

| Path | Result |
| --- | --- |
| Ordinary `timeouts.ForCreate(meta, d)` | Create starts with 45 minutes. After 10 minutes, readiness has at most 35 minutes left. |
| Existing `timeouts.ForCreateUpdate(meta, d)` with `d.IsNewResource()` true | The same 45-minute Create budget. The selector does not require combining lifecycle callbacks. |
| `timeouts.ForUpdate(meta, d)` inside Create | Only 9 minutes, despite identical defaults. Restore `ForCreate` and defer cancellation. |
| Explicit `return resourceServiceNameRead(d, meta)` after success | Read calls `timeouts.ForRead(meta, d)` and defers cancellation. Its 2 minutes belong to lifecycle Read, not the readiness GET. |

In contrast, the [typed wrapper][impl-create-handoff] gives its automatic Read the remaining Create time, not the 2-minute Read override.

<a name="impl-create-timeout"></a>

### Setting the typed Create timeout

**Ordinary Create.** The [typed example][impl-typed-crud] sets `Timeout: 30 * time.Minute` under [IMPL-WF-007A]. The wrapper passes a pointer to this duration. Leaving it out supplies a pointer to zero, so without a user override the callback receives an already expired context.

**Service-specific default.** This resource already allows 90 minutes for provisioning. Its existing `r.create` callback takes `ctx` and `metadata`. Keep the default when moving the code, even if another resource uses 30 minutes:

```go
func (r Resource) Create() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 90 * time.Minute,
		Func:    r.create,
	}
}
```

**Shorter prerequisite.** Suppose a readiness check has a two-minute limit before a required settings update. In the callback, after saving ID and identity, bound only that check:

```go
checkCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
err := client.CheckReady(checkCtx, id)
cancel()
if err != nil {
	return fmt.Errorf("checking readiness of %s: %+v", id, err)
}

if err := client.CreateOrUpdateThenPoll(ctx, id, settings); err != nil {
	return fmt.Errorf("updating settings for %s: %+v", id, err)
}
return nil
```

With 40 seconds left in Create, the check has at most 40 seconds. With a two-hour user override, the update and [wrapper Read][impl-create-handoff] share the remaining time, not a fresh 90 minutes. Deriving the check from `context.Background()` would lose both the parent deadline and cancellation.

<a name="impl-read-timeout"></a>

### Following the typed managed Read deadline

**Declared default.** The [ordinary Read][impl-typed-crud] declares five minutes under [IMPL-WF-007A]. If `Read()` delegates, inspect the returned `sdk.ResourceFunc`. For example, this existing resource has a verified exception in `TestResourcesSupportCustomTimeouts` for its registered Terraform type. Moving its callback does not change the permitted 15-minute default:

```go
func (r Resource) Read() sdk.ResourceFunc {
	return r.base.ReadFunc()
}

func (b BaseResource) ReadFunc() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 15 * time.Minute,
		Func:    b.read,
	}
}
```

**Actual deadline.** The same Read callback can receive different budgets:

| Caller | What reaches Read |
| --- | --- |
| Standalone refresh with a saved `read = "12m"` override | Up to 12 minutes, not five. An earlier parent deadline still wins. |
| Import | The custom importer, if present, gets its own bounded context. The subsequent refresh does not reuse that cancelled context. |
| Successful Create or Update with 40 seconds left | At most 40 seconds, even with the 12-minute Read override. A Read error fails the enclosing operation. |

Omitting `Timeout` supplies a non-nil zero. A successful post-Create Read can hide this because it uses the Create context. A refresh with a saved zero starts expired. That differs from older state with no timeout metadata, where the pinned Plugin SDK falls back to 20 minutes.

**Required supplementary request.** Suppose Read has confirmed the target exists and needs a separate settings lookup before flattening. Only the prerequisite check has a one-minute limit:

```go
checkCtx, cancel := context.WithTimeout(ctx, time.Minute)
err := client.CheckAccess(checkCtx, *id)
cancel()
if err != nil {
	return fmt.Errorf("checking access to %s: %+v", id, err)
}

settings, err := client.GetSettings(ctx, *id)
if err != nil {
	return fmt.Errorf("retrieving settings for %s: %+v", id, err)
}
return r.flatten(metadata, id, item, settings)
```

The settings request uses the original `ctx`, not the released child. Neither request can outlive the caller's deadline. A timeout here does not establish [resource absence][impl-read-absence].

<a name="impl-update-timeout"></a>

### Sharing the typed Update deadline

**Registered default.** The [ordinary Update][impl-typed-crud] declares `Timeout: 30 * time.Minute` under [IMPL-WF-007A]. For a replacement-only resource there is no Update callback or Update timeout. For a delegated Update, follow the returned function. This existing service keeps its one-hour default even though Create takes 30 minutes:

```go
func (r Resource) Update() sdk.ResourceFunc {
	return r.base.UpdateFunc()
}

func (b BaseResource) UpdateFunc() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: time.Hour,
		Func:    b.update,
	}
}
```

Omitting `Timeout` in the factory still registers a non-nil pointer. Without an override, even a synchronous GET starts with an expired context. A successful run with `update = "2h"` can mask that omission.

**One budget for several requests.** Suppose the plan requires both a resize and a settings change. After decoding and preparing the requests, only the capacity check has a separate two-minute limit. The resize must finish before the independent settings request:

```go
checkCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
err := client.CheckCapacity(checkCtx, *id, size)
cancel()
if err != nil {
	return fmt.Errorf("checking capacity for %s: %+v", id, err)
}

if err := client.ResizeThenPoll(ctx, *id, size); err != nil {
	return fmt.Errorf("resizing %s: %+v", id, err)
}
if err := client.UpdateSettingsThenPoll(ctx, *id, settings); err != nil {
	return fmt.Errorf("updating settings for %s: %+v", id, err)
}
return nil
```

With 45 seconds left, the check has at most 45 seconds. The writes and [automatic Read][impl-read-timeout] get only what remains. With a two-hour override, reapplying `context.WithTimeout(ctx, time.Hour)` to the whole callback would cut the budget in half. Copying the deadline onto `context.Background()` would lose cancellation even if the deadline matched.

<a name="impl-delete-timeout"></a>

### Sharing the typed Delete deadline

**Registered default.** The [ordinary Delete][impl-typed-crud] declares `30 * time.Minute` under [IMPL-WF-007A]. Even an intentional state-only release needs a positive default. For a delegated Delete, check the returned function. This existing resource keeps its verified 24-hour default when the callback moves into a shared factory:

```go
func (r Resource) Delete() sdk.ResourceFunc {
	return r.base.DeleteFunc()
}

func (b BaseResource) DeleteFunc() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 24 * time.Hour,
		Func:    b.delete,
	}
}
```

**Saved timeout.** Suppose the resource was created with `delete = "2h"` and then removed from configuration. The destroy plan can carry those two hours forward. Without an override, a saved 30-minute default can likewise survive a change to 45 minutes. Neither run proves the current factory sets a positive default. Omitting `Timeout` registers zero, so a new instance that saves zero starts Delete with an expired context.

**One budget.** In the [coordinated detach and cleanup examples][impl-delete], pass the supplied `ctx` to each helper. If the first detach leaves 45 seconds, the next parent lookup, write and wait together have at most 45 seconds. Do not restart the timer per parent or cap a longer override at the declared default.

<!-- Contract Rule References -->

[IMPL-WF-007A]: ../../rules/implementation/IMPL-WF-007A.md#impl-wf-007a
[IMPL-WF-007B]: ../../rules/implementation/IMPL-WF-007B.md#impl-wf-007b

<!-- Internal Section Anchors -->

[impl-read-timeout]: #impl-read-timeout

<!-- Cross-Document Section Anchors -->

[impl-create-handoff]: ./implementation-handoff.md#impl-create-handoff
[impl-delete]: ./implementation-delete.md#impl-delete
[impl-read-absence]: ./implementation-read.md#impl-read-absence
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource

<!-- IMPLEMENTATION-DEADLINES-EOF -->
