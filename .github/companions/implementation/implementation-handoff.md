# Create callback, readiness and lifecycle handoff

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-HANDOFF-EOF` as the final marker. Stop if either check fails.

<a name="impl-callback-identity"></a>

### Choosing the Create operation and callback

In the [typed Create example][impl-typed-crud], plain `CreateOrUpdateThenPoll` would pass a nil callback even when the user enabled `persist_id_on_create_before_polling_for_completion`. The provider callback records the ID and identity after acceptance, before a polling failure can interrupt Create. When disabled, the provider returns nil. The successful completion writes still run in either case, before any [separate readiness check][impl-create-readiness] and the [handoff to Read][impl-create-handoff].

These alternatives show the request through successful completion under [IMPL-WF-002C]. Each uses a typed ID value, not a pointer. Check the actual client signature and identity declaration before adapting a block.

**Synchronous Create with default identity.** The request returns a response and an error. No poller is involved.

```go
if _, err := client.CreateOrUpdate(ctx, id, properties); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

**Asynchronous Create without Resource Identity.** This existing resource tracks only the Terraform ID. This is not an exception to [IMPL-WF-002] for new resources.

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDCallback(&id)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
return nil
```

**Asynchronous Create with virtual identity.** Here `id` is the complete parent ID. Use the resource's declared identity type for both writes.

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityWithTypeCallback(&id, r.IdentityType())); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id, r.IdentityType())
```

**Multiple requests with default identity.** The same endpoint accepts three different payloads. Only deployment creates the object. Validation cannot establish the ID, and a later settings failure must not prevent either completion write.

```go
if err := client.CreateOrUpdateThenPoll(ctx, id, validation); err != nil {
	return fmt.Errorf("validating %s: %+v", id, err)
}

if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, deployment, metadata.SetIDAndIdentityCallback(&id)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id); err != nil {
	return err
}

if err := client.CreateOrUpdateThenPoll(ctx, id, settings); err != nil {
	return fmt.Errorf("updating settings for %s: %+v", id, err)
}
return nil
```

**Asynchronous client without a callback helper.** This example applies only when the request returns an accepted operation with a poller, the ID is already known and the provider supplies the optional callback. If the client waits internally, invoking the callback after it returns is too late.

```go
result, err := client.CreateOrUpdate(ctx, id, properties)
if err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

if callback := metadata.SetIDAndIdentityCallback(&id); callback != nil {
	if err := callback(); err != nil {
		return err
	}
}

if err := result.Poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("polling for creation of %s: %+v", id, err)
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

<a name="impl-create-readiness"></a>

### Waiting for service readiness after Create

Suppose the developer has observed that the service can still report `Configuring` after the SDK reports success. This implementation uses the service's existing GET poller to confirm `Ready` under [IMPL-WF-007]. It checks after one minute, treats only `Configuring` as pending and returns an error on failure or cancellation.

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityCallback(&id)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

metadata.SetID(id)
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id); err != nil {
	return err
}

readiness := custompollers.NewReadinessPoller(client, id, serviceapi.ReadinessStateReady, []serviceapi.ReadinessState{
	serviceapi.ReadinessStateConfiguring,
})
poller := pollers.NewPoller(readiness, time.Minute, pollers.DefaultNumberOfDroppedConnectionsToAllow)
if err := poller.PollUntilDone(ctx); err != nil {
	return fmt.Errorf("waiting for %s to become ready: %+v", id, err)
}
return nil
```

The first helper identifies request, callback and provisioning failures. The second wait makes a fresh observation using the remaining Create deadline. The same code applies if the SDK also saw `Ready` but the service can report it prematurely. The GET does not resubmit the write. The [ordinary typed example][impl-typed-crud] has no follow-up wait; neither pattern is a reason to change the other.

<a name="impl-create-handoff"></a>

### Handing off from Create to Read

**Typed Create.** In the [synchronous example][impl-callback-identity], returning the identity setter's result finishes Create. On success the wrapper calls Read once with the remaining Create time and returns its result. On failure it skips Read. Returning `r.Read().Func(ctx, metadata)` instead of success would run the same refresh twice on the successful path ([IMPL-WF-002F]).

**Required follow-up.** Suppose activation needs the newly created revision and returns a non-sensitive computed `creation_reference` that GET never returns. After the ID and identity writes, this GET supplies activation, not Terraform's final refresh. Here `model` is the decoded `ServiceNameResourceModel` and activation is synchronous:

```go
current, err := client.Get(ctx, id)
if err != nil {
	return fmt.Errorf("retrieving %s for activation: %+v", id, err)
}
if current.Model == nil || current.Model.Revision == nil {
	return fmt.Errorf("retrieving %s for activation: `revision` was missing", id)
}

result, err := client.Activate(ctx, id, *current.Model.Revision)
if err != nil {
	return fmt.Errorf("activating %s: %+v", id, err)
}
if result.Model == nil || result.Model.CreationReference == nil {
	return fmt.Errorf("activating %s: `creation_reference` was missing", id)
}

model.CreationReference = *result.Model.CreationReference
return metadata.Encode(&model)
```

In [typed Read][impl-typed-crud], build `state` from the current response as usual. Before the final identity write and encode, carry over only the creation reference. A fresh import has no saved reference:

```go
var previous ServiceNameResourceModel
if err := metadata.Decode(&previous); err != nil {
	return fmt.Errorf("decoding: %+v", err)
}
state.CreationReference = previous.CreationReference
```

**Untyped Create with default identity.** Without the typed wrapper the caller invokes Read explicitly:

```go
if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, parameters, sdk.SetIDAndIdentityCallback(meta, &id, d)); err != nil {
	return fmt.Errorf("creating %s: %+v", id, err)
}

d.SetId(id.ID())
if err := pluginsdk.SetResourceIdentityData(d, &id); err != nil {
	return err
}
return resourceServiceNameRead(d, meta)
```

The [typed Read][impl-typed-crud] writes identity independently of Create. In the untyped Read, after a successful lookup and state mapping, return `pluginsdk.SetResourceIdentityData(d, id)` with the parsed ID pointer. A not-found path that clears the ID returns before this write.

<a name="impl-update-handoff"></a>

### Handing off from typed Update to Read

**Ordinary Update.** The [typed PUT example][impl-typed-crud] needs a GET to build the request. After the write completes, `return nil` lets the wrapper call lifecycle Read once and return its result. Returning `r.Read().Func(ctx, metadata)` would refresh twice if the first Read succeeded. An Update error skips Read; a Read error fails the enclosing operation ([IMPL-WF-002F]).

**Output available only on Update.** Suppose a change of tier issues a new, non-sensitive `change_reference`. Only the synchronous change response returns it. GET supplies the current tier and status, but cannot recover the reference. Here the tier change is the last planned operation and `model` holds the decoded plan:

```go
type ChangeOutput struct {
	ChangeReference string `tfschema:"change_reference"`
}
```

```go
result, err := client.ChangeTier(ctx, *id, model.Tier)
if err != nil {
	return fmt.Errorf("changing tier for %s: %+v", id, err)
}
if result.Model == nil || result.Model.ChangeReference == nil || *result.Model.ChangeReference == "" {
	return fmt.Errorf("changing tier for %s: `change_reference` was missing", id)
}
return metadata.Encode(&ChangeOutput{ChangeReference: *result.Model.ChangeReference})
```

The checked encode writes just the reference. In Read, after mapping the current GET into `state`, recover that field before the usual identity write and final encode:

```go
var saved ChangeOutput
if err := metadata.Decode(&saved); err != nil {
	return fmt.Errorf("decoding change reference: %+v", err)
}
state.ChangeReference = saved.ChangeReference
```

If the reference changed from `A` to `B`, Read must retain `B` alongside the current remote status. Copying the pre-Update snapshot would restore `A`. Encoding a fresh model without the assignment would clear `B`. An import with no saved reference has neither value.

<!-- Contract Rule References -->

[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002C]: ../../rules/implementation/IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002F]: ../../rules/implementation/IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-007]: ../../rules/implementation/IMPL-WF-007.md#impl-wf-007

<!-- Internal Section Anchors -->

[impl-callback-identity]: #impl-callback-identity
[impl-create-handoff]: #impl-create-handoff
[impl-create-readiness]: #impl-create-readiness

<!-- Cross-Document Section Anchors -->

[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud

<!-- IMPLEMENTATION-HANDOFF-EOF -->
