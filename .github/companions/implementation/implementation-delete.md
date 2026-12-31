# Typed Delete inputs, completion and protections

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-DELETE-EOF` as the final marker. Stop if either check fails.

<a name="impl-delete-inputs"></a>

### Selecting inputs for typed Delete

**ID only.** The [ordinary Delete][impl-typed-crud] needs only the parsed ID under [IMPL-SCHEMA-006B]. Do not decode a model just because Create does. When replacing A with B, Delete still targets A. The raw configuration and plan can both be null.

**Additional saved fields.** In the [coordinated detach below][impl-delete], the ID supplies `MemberKey` but not the parents. This coordinator always owns at least one link. Its [Read mapping][impl-read-state] reconstructs the complete list of owned parent IDs on refresh and supported import. Under [IMPL-WF-001C], decode that list and parse every ID before the first detach:

```go
var state struct {
	ParentIds []string `tfschema:"parent_ids"`
}
if err := metadata.Decode(&state); err != nil {
	return fmt.Errorf("decoding saved links for %s: %+v", id, err)
}
if len(state.ParentIds) == 0 {
	return fmt.Errorf("detaching %s: missing `parent_ids` in state", id)
}

parentIDs := make([]serviceapi.ParentId, 0, len(state.ParentIds))
for _, raw := range state.ParentIds {
	parentID, err := serviceapi.ParseParentID(raw)
	if err != nil {
		return fmt.Errorf("parsing `parent_ids` for %s: %+v", id, err)
	}
	parentIDs = append(parentIDs, *parentID)
}
```

An import that saved only the member key could decode successfully with no parents. Here no other source identifies the owned links. Stop rather than report success from an empty loop or detach every matching link in Azure. A nonempty list is not proof of completeness either: trace all links through the final state writer. Use each parent's **current** membership list for the [selective write][impl-associations].

**Field-specific access.** A different resource has an existing helper that requires raw `TypeSet` elements. Its refresh and importer establish the complete set, and no configured features is a valid outcome. Only the feature removal is conditional; the primary deletion still follows:

```go
features := metadata.ResourceData.Get("feature").(*pluginsdk.Set).List()
if len(features) > 0 {
	if err := r.removeFeatures(ctx, *id, features); err != nil {
		return fmt.Errorf("removing features for %s: %+v", id, err)
	}
}
```

<a name="impl-delete"></a>

### Completing a typed managed Delete

Start with [what the resource owns][IMPL-WF-009] and [what the effective settings permit][impl-delete-protections]. In the [ordinary asynchronous example][impl-typed-crud], `DeleteThenPoll` completes the only operation. For [a reference, membership, binding or standalone setting][impl-associations], the required operation may instead be a parent write, a binding deletion or a reset. Check [when each request completes][impl-delete-completion], not just the lifecycle method name.

Under [IMPL-WF-002G], a successful return tells Terraform it can forget the resource. There is no automatic Read to discover unfinished work. These independent excerpts use the parsed persisted ID and the supplied `ctx`. The example errors are safe to include.

**Synchronous deletion.** Here a 404 on this DELETE confirms the target is already absent. No other work is required. If the API does not establish that meaning, propagate the error instead.

```go
if resp, err := client.Delete(ctx, *id); err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return nil
	}
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

**Coordinated detachment.** Use `parentIDs` from the [saved links][impl-delete-inputs]. For each parent, `detachMember` locks it, reads it and performs the [single-member removal][impl-associations] through completion. Use this lookup inside that helper when the link cannot outlive its parent:

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	if response.WasNotFound(parent.HttpResponse) {
		return nil
	}
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
```

The helper's `nil` completes **one** link. A missing first parent does not excuse skipping the second. A 403, timeout or incomplete response must reach Terraform:

```go
for _, parentID := range parentIDs {
	if err := detachMember(ctx, parentID, id.MemberKey); err != nil {
		return fmt.Errorf("detaching %s from %s: %+v", id, parentID, err)
	}
}
return nil
```

**Soft deletion and conditional purge.** Here `purgeEnabled` is the effective provider setting. The service permits soft deletion under protection but prohibits purge. When enabled, `purgeProtection` must return the verified policy or an error. The parsed target supplies both IDs. These helpers wait for completion and handle already absent targets at their respective endpoints. An absent live object alone says nothing about the deleted copy.

```go
purge := false
if purgeEnabled {
	protected, err := purgeProtection(ctx, *id)
	if err != nil {
		return fmt.Errorf("checking purge protection for %s: %+v", id, err)
	}
	purge = !protected
}
if err := client.DeleteThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
if purge {
	if err := deleted.PurgeThenPoll(ctx, deletedID); err != nil {
		return fmt.Errorf("purging %s: %+v", id, err)
	}
}
return nil
```

**Additional cleanup.** Here `helperID` identifies an exclusively owned object derived from the persisted ID. It can survive the primary object. A synchronous 404 confirms only primary absence. The helper must still be removed:

```go
if resp, err := client.Delete(ctx, *id); err != nil && !response.WasNotFound(resp.HttpResponse) {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
if err := helpers.DeleteThenPoll(ctx, helperID); err != nil {
	return fmt.Errorf("deleting generated helper %s: %+v", helperID, err)
}
return nil
```

**Intentional release.** This resource tracks a built-in policy that cannot be deleted and has no reset obligation. Validate its ID and leave the policy in place:

```go
if _, err := policies.ParsePolicyID(metadata.ResourceData.Id()); err != nil {
	return err
}
return nil
```

<a name="impl-delete-completion"></a>

### Waiting for typed Delete operations

Under [IMPL-WF-007], the [synchronous Delete][impl-delete] and a long-running DELETE can both return HTTP 204. Inspect the generated client for the selected API version. These independent examples use a parsed `id`, the operation's `opts` and the supplied `ctx`. Errors are safe to include.

**Wait on the original response.** Use `DeleteThenPoll` for a new long-running DELETE when available. If only a response poller is available, or existing code already waits explicitly, check both phases:

```go
result, err := client.Delete(ctx, *id, opts)
if err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
if err := result.Poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("polling for deletion of %s: %+v", id, err)
}
return nil
```

Calling `DeleteThenPoll` after `Delete` would submit another DELETE. Discarding the poller instead would let Terraform remove the instance from state before completion.

**Confirm propagation after SDK completion.** Here the developer has established that the target can reappear briefly. The existing check requires two consecutive GETs returning 404 at the deletion poller's default interval. A 200 restarts the count. This is not a requirement for other resources.

```go
if err := client.DeleteThenPoll(ctx, *id, opts); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
poller := custompollers.NewEventualConsistencyPoller(2, func(pollerCtx context.Context) (*http.Response, error) {
	result, err := client.Get(pollerCtx, *id)
	return result.HttpResponse, err
}, custompollers.DefaultDeletionEventualConsistencyPollerOptions())
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("confirming deletion of %s: %+v", id, err)
}
return nil
```

Both waits share the [Delete deadline][impl-delete-timeout]. A failed wait stops dependent cleanup and reaches Terraform. The GETs check visibility, not the status of a second DELETE.

<a name="impl-delete-protections"></a>

### Applying Delete protections to the right operation

Under [IMPL-WF-009], compare these independent callbacks after parsing the persisted ID. The booleans represent effective settings from `features.From(metadata.Client)`, including defaults when omitted. The clients handle verified absence and wait for completion. Errors here are safe to include.

**Refuse a prohibited deletion.** Here parent protection defaults to enabled. The service requires an empty parent. `listOwnedChildren` returns all validated child IDs, an explicit empty slice for none, or an error for an incomplete lookup. Disabling child deletion does not prevent removal of an empty parent.

```go
if preventDeletion {
	return fmt.Errorf("deleting %s: `prevent_deletion` is enabled", id)
}
childIDs, err := listOwnedChildren(ctx, *id)
if err != nil {
	return fmt.Errorf("listing children of %s: %+v", id, err)
}
if len(childIDs) > 0 && !deleteChildren {
	return fmt.Errorf("deleting %s: children remain and `delete_children` is disabled", id)
}
for _, childID := range childIDs {
	if err := children.DeleteThenPoll(ctx, childID); err != nil {
		return fmt.Errorf("deleting %s: %+v", childID, err)
	}
}
if err := parents.DeleteThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

**Detach and optionally retain.** Both IDs are recoverable from the persisted target even on retry. The link must go in either mode. Only the generated object is retained in detach-only mode. `detach` succeeds if the link is already gone.

```go
if err := detach(ctx, parentID, objectID); err != nil {
	return fmt.Errorf("detaching %s from %s: %+v", objectID, parentID, err)
}
if !detachOnly {
	if err := objects.DeleteThenPoll(ctx, objectID); err != nil {
		return fmt.Errorf("deleting %s: %+v", objectID, err)
	}
}
return nil
```

**Select a request option.** Unlike the [separate purge operation][impl-delete], this API soft-deletes by default and accepts a permanent deletion option on the same request. Here the setting alone determines permission. The generated client omits a nil option. No second request or protection lookup is needed.

```go
opts := items.DefaultDeleteOperationOptions()
if purgeEnabled {
	opts.ForceToPurge = pointer.To(true)
}
if err := client.DeleteThenPoll(ctx, *id, opts); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

<!-- Contract Rule References -->

[IMPL-SCHEMA-006B]: ../../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002G]: ../../rules/implementation/IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007
[IMPL-WF-009]: ../../rules/implementation/IMPL-WF-009.md#impl-wf-009

<!-- Internal Section Anchors -->

[impl-delete]: #impl-delete
[impl-delete-completion]: #impl-delete-completion
[impl-delete-inputs]: #impl-delete-inputs
[impl-delete-protections]: #impl-delete-protections

<!-- Cross-Document Section Anchors -->

[impl-associations]: ./implementation-associations.md#impl-associations
[impl-delete-timeout]: ./implementation-deadlines.md#impl-delete-timeout
[impl-read-state]: ./implementation-read.md#impl-read-state
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud

<!-- IMPLEMENTATION-DELETE-EOF -->
