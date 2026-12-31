# Resource Identity in Read and List

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-IDENTITY-EOF` as the final marker. Stop if either check fails.

<a name="impl-identity"></a>

### Resource Identity wiring

Under [IMPL-WF-002D], the [typed resource][impl-typed-resource] supplies `Identity()` to the wrapper. The wrapper installs the schema and identity-aware importer, then invokes any `CustomImporter`. In the [untyped example][impl-untyped-resource], the resource supplies both explicitly. If it already has an import check, preserve it with `pluginsdk.ImporterValidatingIdentityThen(&servicenametype.ServiceNameId{}, validateImport)` rather than switching to a passthrough.

For a virtual resource whose entire identity is its parent's ID, suppose the last segment is `ParentName`. The default identity would expose `name`. To expose `parent_name`, the typed resource returns the parent ID type from `Identity()` and implements the override:

```go
func (r Resource) IdentityType() pluginsdk.ResourceTypeForIdentity {
	return pluginsdk.ResourceTypeForIdentityVirtual
}
```

Pass that same type to each identity writer, for example `pluginsdk.SetResourceIdentityData(metadata.ResourceData, id, r.IdentityType())` in Read. For an untyped virtual resource supply `pluginsdk.ResourceTypeForIdentityVirtual` to both the importer and schema generator as well as the writers. Adding a test flag alone does not change these keys.

<a name="impl-read-identity"></a>

#### Reconstructing Resource Identity in Read and List

Under [IMPL-WF-002C], start with the managed ID, not the identity already in state. In these default-identity examples, Read has parsed `metadata.ResourceData.Id()` and confirmed the object exists. List has parsed the current item's Azure ID [case-insensitively][impl-ids], created fresh `meta` and called `meta.SetID(id)`. Both have a complete `item` and a typed ID pointer. For a virtual resource, pass the [declared override][impl-identity] to the setter.

**Shared state writer.** Read returns `r.flatten(metadata, id, item)`. The shared helper writes both identity and state:

```go
func (Resource) flatten(metadata sdk.ResourceMetaData, id *items.ItemId, item *items.Item) error {
	state := ItemModel{Name: id.ItemName, Enabled: item.Enabled}
	if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
		return err
	}
	return metadata.Encode(&state)
}
```

Inside the List loop, use that same helper without a second setter:

```go
if err := r.flatten(meta, id, item); err != nil {
	sdk.SetErrorDiagnosticAndPushListResult(result, push, "encoding item", err)
	return
}
```

**Shared model conversion only.** In this existing resource `r.flatten(id, item)` returns an `ItemModel` by value without writing anything. Read completes the mapping:

```go
state := r.flatten(id, item)
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
	return err
}
return metadata.Encode(&state)
```

Here the List loop also needs its own write:

```go
state := r.flatten(id, item)
if err := pluginsdk.SetResourceIdentityData(meta.ResourceData, id); err != nil {
	sdk.SetErrorDiagnosticAndPushListResult(result, push, "setting item identity", err)
	return
}
if err := meta.Encode(&state); err != nil {
	sdk.SetErrorDiagnosticAndPushListResult(result, push, "encoding item", err)
	return
}
```

In both cases continue the [List loop][impl-list-scope] with `sdk.EncodeListResult(ctx, meta.ResourceData, &result)`. A successful List write cannot supply Read's identity.

**Check without saved identity.** For a group-scoped item, compare `subscription_id`, `resource_group_name` and `name` with the parsed ID, including user-supplied casing. With the setter removed, an ordinary refresh or import by identity can reuse those values. Older state containing only the ID and an import by ID can instead fail with `Missing Resource Identity After Read`. A partial write can leave keys unset without that diagnostic.

<!-- Contract Rule References -->

[IMPL-WF-002C]: ../../rules/implementation/IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002D]: ../../rules/implementation/IMPL-WF-002D.md#impl-wf-002d

<!-- Internal Section Anchors -->

[impl-identity]: #impl-identity

<!-- Cross-Document Section Anchors -->

[impl-ids]: ./implementation-ids.md#impl-ids
[impl-list-scope]: ./implementation-list.md#impl-list-scope
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource

<!-- IMPLEMENTATION-IDENTITY-EOF -->
