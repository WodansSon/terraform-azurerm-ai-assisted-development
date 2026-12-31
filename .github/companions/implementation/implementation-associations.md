# Standalone associations and parent ownership

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-ASSOCIATIONS-EOF` as the final marker. Stop if either check fails.

<a name="impl-associations"></a>

### Sharing a parent with a standalone resource

Under [IMPL-WF-009], follow the same property through both resources. Suppose the parent exposes `description` but no `member_keys` argument or block. Each association owns one case-sensitive `member_key` in the Azure parent's `MemberKeys` collection. Compare [adding a link with import protection][impl-import-checks], [checking membership in Read][impl-read-absence] and [locating the member before Update][impl-update-absence]. An existing parent does not prove that a particular link exists.

**Parent Update and link Delete.** These excerpts start after parsing the target and taking the same parent lock in each writer. Hold it through the write. Here the GET returns a complete, writable parent. `MemberKeys` is a pointer to a slice of unique strings. The PUT replaces the collection and expects `[]` to remove the last member. Start each operation with a fresh snapshot:

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
```

For a planned description change, keep the retrieved keys, not a list from the parent's prior Terraform state. If another resource just detached `blue`, a stale list could put it back:

```go
parent.Model.Description = pointer.To(config.Description)
if err := parents.CreateOrUpdateThenPoll(ctx, parentID, *parent.Model); err != nil {
	return fmt.Errorf("updating %s: %+v", parentID, err)
}
return nil
```

For link Delete, `id` identifies the parent and member. Here a complete list without that key already satisfies the only removal obligation. Removing `blue` from `[red, blue, green]` leaves `[red, green]`:

```go
keys := *parent.Model.MemberKeys
i := slices.Index(keys, id.MemberKey)
if i == -1 {
	return nil
}
*parent.Model.MemberKeys = slices.Delete(keys, i, i+1)
if err := parents.CreateOrUpdateThenPoll(ctx, parentID, *parent.Model); err != nil {
	return fmt.Errorf("removing %s from %s: %+v", id, parentID, err)
}
return nil
```

**Parent establishes the link.** In a different design the parent supplies the keys on Create. Association Create checks the requested membership in the complete response before recording its ID and identity. There is no second attachment to write or adopt. Association Delete still owns the detach above:

```go
if !slices.Contains(*parent.Model.MemberKeys, id.MemberKey) {
	return fmt.Errorf("creating %s: member was not found in %s", id, parentID)
}
metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

**Single reference.** Here the persisted pair owns only the named link, not the slot itself. In the locked, complete parent model, `Target` is a `*string` without `omitempty`. This API clears the reference on JSON `null`. A different current target belongs to another link:

```go
if parent.Model.Target == nil || *parent.Model.Target != id.MemberKey {
	return nil
}
parent.Model.Target = nil
if err := parents.CreateOrUpdateThenPoll(ctx, parentID, *parent.Model); err != nil {
	return fmt.Errorf("detaching %s from %s: %+v", id, parentID, err)
}
return nil
```

**Standalone setting.** In this example the service defines `-1` as inheritance. Sending today's parent value instead would pin it after the parent changes. The synchronous PUT replaces only the setting:

```go
if _, err := settings.CreateOrUpdate(ctx, *id, serviceapi.Setting{Value: -1}); err != nil {
	return fmt.Errorf("restoring inheritance for %s: %+v", id, err)
}
return nil
```

**Independently addressable association.** Here the persisted ID identifies an Azure binding with its own delete operation. Neither endpoint is the target:

```go
if err := bindings.DeleteThenPoll(ctx, *id); err != nil {
	return fmt.Errorf("deleting %s: %+v", id, err)
}
return nil
```

To demonstrate preservation in the collection example, attach `red` and `blue`, change only the parent description and check both links. Remove only `blue` and inspect the surviving parent before teardown: the new description and `red` remain, `blue` does not. Destroying the parent at the same time would mask a skipped detach.

<!-- Contract Rule References -->

[IMPL-WF-009]: ../../rules/implementation/IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[impl-import-checks]: ./implementation-create.md#impl-import-checks
[impl-read-absence]: ./implementation-read.md#impl-read-absence
[impl-update-absence]: ./implementation-update-results.md#impl-update-absence

<!-- IMPLEMENTATION-ASSOCIATIONS-EOF -->
