# Typed Read state, scope and absence

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-READ-EOF` as the final marker. Stop if either check fails.

<a name="impl-read-state"></a>

### Choosing which values survive a typed Read

The [ordinary Read][impl-typed-crud] reconstructs every field. The [creation reference][impl-create-handoff] cannot be reconstructed. Under [IMPL-WF-002H], decide which case applies to each field, not to the entire response. These excerpts follow a successful lookup and required response checks. Keep the applicable identity write before encoding.

**Conditional preservation.** Here `props.Masked` is a required Boolean. GET withholds the state-backed `value` only in masked mode. Otherwise an absent value means removal, represented by `""`. An absent `description` always means removal. Neither field is write-only.

```go
state := ItemModel{
	Name:        id.ItemName,
	Masked:      props.Masked,
	Description: pointer.From(props.Description),
}
if state.Masked {
	var previous ItemModel
	if err := metadata.Decode(&previous); err != nil {
		return fmt.Errorf("internal-error: decoding saved state for %s", id)
	}
	state.Value = previous.Value
} else {
	state.Value = pointer.From(props.Value)
}
return metadata.Encode(&state)
```

With a saved value, a masked refresh retains it but still clears a removed description. A masked import without a saved value leaves `value` empty. Switching to unmasked mode uses the current response even if the old value was sensitive. The decode diagnostic omits potentially sensitive input.

**Existing implementation with an equivalent result.** In this other model, `package_path` is a local deployment input that GET never returns. The only other tags are `name`, `enabled` and `description`. GET always supplies `enabled`; omission clears `description`.

```go
var state DeploymentModel
if err := metadata.Decode(&state); err != nil {
	return fmt.Errorf("decoding: %+v", err)
}
state.Name = id.DeploymentName
state.Enabled = props.Enabled
state.Description = pointer.From(props.Description)
return metadata.Encode(&state)
```

The decoded `package_path` survives while `false` replaces `true` and an absent description replaces the old text. Guarding that last assignment with `if props.Description != nil` would retain stale text. Conversely, encoding a fresh model without carrying over `package_path` would erase it. Check the [final write][impl-state-writes], not just the initializer.

<a name="impl-read-ownership"></a>

### Showing external changes without exposing internal metadata

Under [IMPL-SCHEMA-001], this resource manages the entire optional `tags` map. The verified GET returns all tags (nil means none), the current `enabled` flag (optional, default `true`), the effective `mode` (optional and computed) and a computed `status`. After the required response and identity checks, use the same mapping on refresh and fresh import:

```go
state := ItemModel{
	Name:    id.ItemName,
	Tags:    pointer.From(model.Tags),
	Enabled: props.Enabled,
	Mode:    props.Mode,
	Status:  props.Status,
}
return metadata.Encode(&state)
```

If configuration sets only `environment = "production"` and someone adds `owner = "John"` in Azure, Read returns both tags. Without `ignore_changes`, the next plan removes `owner`. Filtering to previously saved keys would hide that change. If someone deletes `environment`, Read drops it so Terraform can restore it. Likewise, Read reports `false` even when the schema default is `true`. The service-selected `mode` and reported `status` belong in state even when absent from configuration.

**Mixed ownership.** On a different resource the service reserves the exact tag name `system-link` case-insensitively. Its value is exposed as the computed `link` through `props.Link`. The service regenerates the tag on every write. Use the provider's `internal/tags` helper to exclude only that key from the user map:

```go
state := LinkedItemModel{
	Name: id.ItemName,
	Tags: pointer.From(tags.Filter(model.Tags, "system-link")),
	Link: props.Link,
}
return metadata.Encode(&state)
```

Copying every tag here would plan removal of `system-link` after every refresh. Filtering all unknown keys would also hide a legitimate `owner` change. Neither decision depends on whether saved tags exist.

<a name="impl-read-scope"></a>

### Preserving the managed target after Create or import

Apply [IMPL-SCHEMA-006B] to the object identified by state, not to the provider's current defaults. Start with the [configured child][impl-create-scope] or an accepted import of that same child. In this typed Read, the GET is authoritative and the model contains only the name and parent ID:

```go
id, err := serviceapi.ParseChildID(metadata.ResourceData.Id())
if err != nil {
	return err
}
resp, err := client.Get(ctx, *id)
if err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return metadata.MarkAsGone(id)
	}
	return fmt.Errorf("retrieving %s: %+v", id, err)
}
if resp.Model == nil {
	return fmt.Errorf("retrieving %s: `model` was nil", id)
}
parent := serviceapi.NewParentID(id.SubscriptionId, id.ResourceGroupName, id.ParentName)
state := ChildModel{Name: id.ChildName, ParentId: parent.ID()}
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
	return err
}
return metadata.Encode(&state)
```

With provider A and a child in B, the GET, `parent_id` and Resource Identity all refer to B. If a parent lookup is needed, pass `parent` to it. Rebuilding the child in A instead can turn a 404 there into [false removal][impl-read-absence]. Compare the [SDK migration][migration-target] even if this callback did not change.

**Virtual resource.** This untyped setting uses the complete parent ID as its own ID. The helper reads just that setting and propagates request and state errors:

```go
parent, err := serviceapi.ParseParentID(d.Id())
if err != nil {
	return err
}
return readSetting(ctx, d, *parent)
```

**Ordered relationship.** The import format is `source|destination`. Both components have the same type, so swapping them still parses. Use the same roles when looking up and removing the relationship:

```go
link, err := commonids.ParseCompositeResourceID(d.Id(), &commonids.ResourceGroupId{}, &commonids.ResourceGroupId{})
if err != nil {
	return err
}
return readLink(ctx, d, *link.First, *link.Second)
```

**Data-plane URL.** Here the custom parser returns a validated endpoint and key, not an ARM subscription. The existing resolver needs the provider subscription to find the account for that exact endpoint. A failed resolution is not evidence that the key is gone:

```go
id, err := parse.KeyID(d.Id())
if err != nil {
	return err
}
client, err := clients.ForEndpoint(ctx, account.From(meta).SubscriptionId, id.Endpoint)
if err != nil {
	return fmt.Errorf("resolving the key client: %+v", err)
}
return readKey(ctx, d, client, id.Key)
```

An independent [linked ID returned by Azure][impl-ids] keeps its own scope. It does not supply missing segments of the managed ID.

**Supported version change.** In this untyped example, [Create][versioned-create] saves `https://vault.example.invalid/secrets/item/v1`. Changing the value creates version `v2` of the same object. The endpoint and name stay fixed. Assume no intervening writes.

| Operation | Request and resulting state |
| --- | --- |
| [Update][versioned-update] | Write by name, then GET the latest version. Parse the returned versioned ID and save `https://vault.example.invalid/secrets/item/v2` with `d.SetId` before calling Read. |
| [Read][versioned-read] | GET the latest version by name. `version` comes from the response (`v2`), but `resource_id` uses the saved version and must end in `/versions/v2`. Both `versionless_id` and `resource_versionless_id` stay unchanged. |
| Later metadata update | Parse the saved ID and update the latest version at the same endpoint and name. |
| [Delete][versioned-delete] | Parse the saved ID and pass the endpoint and name to the [delete request][versioned-delete-request], not the version. |

Without the Update ID write, Read can still report `version = "v2"` while the saved ID and `resource_id` point to `v1`. Both reviews accept the supported transition and report a proven stale ID or redirect once per cause. Other operations may require a specific version; check their request builders.

<a name="impl-read-absence"></a>

### Distinguishing a missing resource from a failed Read

In the [typed Read example][impl-typed-crud], a target 404 returns `metadata.MarkAsGone(id)`, a failed request such as a 403 returns an error, and a successful GET with no required model also returns an error. These variations apply [IMPL-WF-002G] before the final identity write and encode. Contrast the [same lookups during Update][impl-update-absence].

**Supplementary lookups.** The target exists. Its definition supplies a required name. A missing definition is an error, not proof that the target disappeared. The settings endpoint, in contrast, returns 404 when the optional block is unset. Starting with a fresh `state` leaves that block empty even if it was previously configured.

```go
definition, err := definitions.Get(ctx, definitionID)
if err != nil {
	return fmt.Errorf("retrieving %s for %s: %+v", definitionID, id, err)
}
if definition.Model == nil || definition.Model.Name == nil {
	return fmt.Errorf("retrieving %s: `name` was missing", definitionID)
}
state.DefinitionName = *definition.Model.Name

settings, err := client.GetSettings(ctx, *id)
if err != nil {
	if !response.WasNotFound(settings.HttpResponse) {
		return fmt.Errorf("retrieving settings for %s: %+v", id, err)
	}
} else {
	if settings.Model == nil || settings.Model.Enabled == nil {
		return fmt.Errorf("retrieving settings for %s: `enabled` was missing", id)
	}
	state.Settings = []SettingsModel{{Enabled: *settings.Model.Enabled}}
}
```

**Relationship membership.** Here `id` identifies the link. It cannot survive deletion of its parent. The parent GET returns the complete, unpaged list of canonical, case-sensitive member keys. An omitted list is an incomplete response; a present empty list confirms the link is gone.

```go
parent, err := parents.Get(ctx, parentID)
if err != nil {
	if response.WasNotFound(parent.HttpResponse) {
		return metadata.MarkAsGone(id)
	}
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.MemberKeys == nil {
	return fmt.Errorf("retrieving %s: `member_keys` was missing", parentID)
}
if !slices.Contains(*parent.Model.MemberKeys, id.MemberKey) {
	return metadata.MarkAsGone(id)
}
```

**Alternative locations.** The same logical object can move between two known locations. Here a 404 rules out only the queried location. Use the successful response for mapping and retain the logical ID, not the last location queried.

```go
locationID := primaryID
resp, err := client.Get(ctx, locationID)
if err != nil && response.WasNotFound(resp.HttpResponse) {
	locationID = secondaryID
	resp, err = client.Get(ctx, locationID)
}
if err != nil {
	if response.WasNotFound(resp.HttpResponse) {
		return metadata.MarkAsGone(id)
	}
	return fmt.Errorf("retrieving %s at %s: %+v", id, locationID, err)
}
if resp.Model == nil {
	return fmt.Errorf("retrieving %s at %s: `model` was nil", id, locationID)
}
```

**Effective setting.** Suppose the resource manages a registration, not the permanent record returned by GET. After checking the request error, only an explicit `false` here confirms deregistration. This is not a deletion rule for ordinary Boolean arguments.

```go
if resp.Model == nil || resp.Model.Registered == nil {
	return fmt.Errorf("retrieving %s: `registered` was missing", id)
}
if !*resp.Model.Registered {
	return metadata.MarkAsGone(id)
}
```

**State-only lifecycle.** An existing one-shot operation has no independently readable object or Resource Identity. Its parsed ID supplies the only state field. Looking up the parent would test a different object.

```go
id, err := parse.RunID(metadata.ResourceData.Id())
if err != nil {
	return err
}
return metadata.Encode(&RunModel{ParentId: id.Parent.ID()})
```

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-006B]: ../../rules/implementation/IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-WF-002G]: ../../rules/implementation/IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ../../rules/implementation/IMPL-WF-002H.md#impl-wf-002h

<!-- Internal Section Anchors -->

[impl-read-absence]: #impl-read-absence

<!-- Cross-Document Section Anchors -->

[impl-create-handoff]: ./implementation-handoff.md#impl-create-handoff
[impl-create-scope]: ./implementation-create.md#impl-create-scope
[impl-ids]: ./implementation-ids.md#impl-ids
[impl-state-writes]: ./implementation-mapping.md#impl-state-writes
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-update-absence]: ./implementation-update-results.md#impl-update-absence
[migration-target]: ./migration-guide.md#migration-target

<!-- External Sources and Examples -->

[versioned-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_create.go#L132-L148
[versioned-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_delete.go#L28-L72
[versioned-delete-request]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_read.go#L127-L131
[versioned-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_read.go#L63-L113
[versioned-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_update.go#L49-L118

<!-- IMPLEMENTATION-READ-EOF -->
