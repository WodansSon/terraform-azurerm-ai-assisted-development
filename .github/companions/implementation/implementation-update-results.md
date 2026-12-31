# Typed Update results, missing targets, payloads and resets

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-UPDATE-RESULTS-EOF` as the final marker. Stop if either check fails.

<a name="impl-update-completion"></a>

#### Completing typed Update writes

Under [IMPL-WF-007], inspect the generated operation for the selected API version. Both PUTs below can return HTTP 200. These independent examples start with a parsed `id` and a prepared `payload`.

**Synchronous PUT.** This client decodes the completed resource. The caller needs only the error:

```go
if _, err := client.CreateOrUpdate(ctx, *id, payload); err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}
return nil
```

**Long-running PUT.** The [ordinary typed Update][impl-typed-crud] uses `CreateOrUpdateThenPoll`. That helper submits once and reports request and polling failures. If only a response poller is available, or an existing implementation already waits explicitly, the equivalent path is:

```go
result, err := client.CreateOrUpdate(ctx, *id, payload)
if err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}
if err := result.Poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("polling for update of %s: %+v", id, err)
}
return nil
```

Discarding `result` here would let the wrapper start Read while the operation was still pending. Calling `CreateOrUpdateThenPoll` after submitting the request would send another PUT.

**Readiness before a dependent write.** Suppose both changes are planned. The service can still reject the settings change while the parent is `Configuring`, even after provisioning succeeds. Its existing `readiness` poller uses fresh GETs until `Ready` and returns terminal errors. The verified initial delay is one minute. The settings PUT is synchronous:

```go
if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
	return fmt.Errorf("updating %s: %+v", id, err)
}

poller := pollers.NewPoller(readiness, time.Minute, pollers.DefaultNumberOfDroppedConnectionsToAllow)
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("waiting for %s to become ready: %+v", id, err)
}
if _, err := settingsClient.CreateOrUpdate(ctx, *settingsId, settings); err != nil {
	return fmt.Errorf("updating %s: %+v", settingsId, err)
}
return nil
```

Each step shares the [Update deadline][impl-update-timeout]. A failed wait stops the settings write and the [wrapper's Read][impl-update-handoff]. A fresh status GET is not a replay of the PUT, even if it checks the same status the SDK observed. The ordinary example needs no additional check.

<a name="impl-update-absence"></a>

#### Handling a missing target during typed Update

**Required target.** Compare the GETs in [typed Read and Update][impl-typed-crud]. Read returns `metadata.MarkAsGone(id)` on confirmed absence. Update returns the retrieval error, including a 404, before building the PUT. Copying the Read branch into Update would clear the ID and return nil. The [wrapper][impl-update-handoff] would then call Read with an empty ID, potentially replacing the lookup error with a parse error. Returning nil without clearing the ID would still skip the required write ([IMPL-WF-002G]).

**Required parent or membership.** For the [same managed link][impl-read-absence], Update needs an existing member in the parent's complete, unpaged list. Keep the link ID on every failure. Only a match permits the planned change:

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	return fmt.Errorf("retrieving %s to update %s: %+v", parentID, id, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
if !slices.Contains(*parent.Model.MemberKeys, id.MemberKey) {
	return fmt.Errorf("updating %s: member was not found in %s", id, parentID)
}
```

**Optional component.** Here the target exists. Both settings removal and a resize are planned. The settings endpoint returns 404 only when the optional settings are already absent. Skip just the unnecessary deletion, not the resize:

```go
settings, err := client.GetSettings(ctx, *id)
if err != nil {
	if !response.WasNotFound(settings.HttpResponse) {
		return fmt.Errorf("retrieving settings for %s: %+v", id, err)
	}
} else if err := client.DeleteSettingsThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting settings for %s: %+v", id, err)
}
if err := client.ResizeThenPoll(ctx, *id, model.Size); err != nil {
	return fmt.Errorf("resizing %s: %+v", id, err)
}
return nil
```

**Alternative location.** In this service only the primary is writable. A primary 404 requires checking the known secondary. Finding the object there confirms failover, not permission to redirect the write. A successful GET here establishes presence; the normal primary path still needs the [writable payload checks][impl-update-payload].

```go
current, err := client.Get(ctx, primaryID)
if err != nil {
	if !response.WasNotFound(current.HttpResponse) {
		return fmt.Errorf("retrieving %s: %+v", primaryID, err)
	}
	if _, err := client.Get(ctx, secondaryID); err != nil {
		return fmt.Errorf("checking %s for failover of %s: %+v", secondaryID, primaryID, err)
	}
	return fmt.Errorf("updating %s: the resource has failed over to %s", primaryID, secondaryID)
}
```

<a name="impl-update-payload"></a>

#### Initializing Update requests

Under [IMPL-PATCH-002], distinguish the structure needed to **send** a request from the existing values needed to **preserve** the resource. These typed Update fragments use a parsed `id` and a decoded `model`.

**Separate PUT model.** Suppose GET returns a read-only endpoint and two writable fields. PUT requires both fields but rejects the endpoint. Only `size` can change in place. The service requires a nonempty `owner` from the current object, so allocating empty properties would not fix an incomplete GET.

```go
existing, err := client.Get(ctx, *id)
if err != nil {
    return fmt.Errorf("retrieving %s: %+v", *id, err)
}
if existing.Model == nil {
    return fmt.Errorf("retrieving %s: `model` was nil", *id)
}
props := existing.Model.Properties
if props == nil {
    return fmt.Errorf("retrieving %s: `properties` was nil", *id)
}
if props.Owner == "" {
    return fmt.Errorf("retrieving %s: `owner` was empty", *id)
}
payload := serviceapi.ItemWrite{
    Properties: &serviceapi.WriteProperties{
        Owner: props.Owner,
        Size:  model.Size,
    },
}
if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
    return fmt.Errorf("updating %s: %+v", *id, err)
}
```

**PATCH request stub.** A different endpoint requires a fixed `kind` and a `properties` object. Its two mutable fields are optional pointers with `omitempty` in the SDK. Omission preserves a field, and `false` disables the feature. Neither the required structure nor the discriminator needs a GET.

```go
d := metadata.ResourceData
if d.HasChanges("enabled", "size") {
    patch := serviceapi.ItemPatch{
        Kind:       serviceapi.KindItem,
        Properties: &serviceapi.PatchProperties{},
    }
    if d.HasChange("enabled") {
        patch.Properties.Enabled = pointer.To(model.Enabled)
    }
    if d.HasChange("size") {
        patch.Properties.Size = pointer.To(model.Size)
    }

    // This endpoint has no PUT operation for updates.
    if err := client.UpdateThenPoll(ctx, *id, patch); err != nil {
        return fmt.Errorf("updating %s: %+v", *id, err)
    }
}
```

Disabling alone sends `{"kind":"Item","properties":{"enabled":false}}`. If a separate optional `policy` resets on `{}`, initializing `policy` in this stub would clear it during that same change. Leave it absent unless the [planned policy change][azure-patch] calls for it.

<a name="impl-update-values"></a>

#### Applying zero values and resets

Under [IMPL-PATCH-002], start from the checked GET. Here the PUT accepts `false`, `0` and `""` literally. An existing `Optional` + `Computed` list retains its members on omission and accepts `[]` to clear. The SDK uses pointers with `omitempty`.

```go
d := metadata.ResourceData
if d.HasChange("enabled") {
    props.Enabled = pointer.To(model.Enabled)
}
if d.HasChange("retry_limit") {
    props.RetryLimit = pointer.To(model.RetryLimit)
}
if d.HasChange("description") {
    props.Description = pointer.To(model.Description)
}
if d.HasChange("items") {
    items := model.Items
    if len(items) == 0 {
        items = []string{}
    }
    props.Items = &items
}
```

`GetOk` can return false for every one of those changes. A pointer to an empty slice sends `[]`; a pointer to a nil slice sends `null`. For a different endpoint, use its verified clear representation. The [typed PUT][impl-typed-crud] sends `{}` for removed tags.

An omitted computed field can still decode to its prior value. For a [planned mode reset][schema-optional-computed], `HasChange("mode")` selects the planned default just as it selects an explicit change. Do not infer a reset from raw null during an unrelated Update.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-WF-002G]: ../../rules/implementation/IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007

<!-- Internal Section Anchors -->

[impl-update-payload]: #impl-update-payload

<!-- Cross-Document Section Anchors -->

[azure-patch]: ./azure-patterns.md#azure-patch
[impl-read-absence]: ./implementation-read.md#impl-read-absence
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-update-handoff]: ./implementation-handoff.md#impl-update-handoff
[impl-update-timeout]: ./implementation-deadlines.md#impl-update-timeout
[schema-optional-computed]: ./schema-tests.md#schema-optional-computed

<!-- IMPLEMENTATION-UPDATE-RESULTS-EOF -->
