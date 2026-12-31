# Typed Update support, decoding and request sequencing

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-UPDATE-EOF` as the final marker. Stop if either check fails.

<a name="impl-update-support"></a>

#### Matching Update to the registered resource

**In-place changes.** In the [split resource example][impl-resource-package], `enabled` and `tags` can change in place. The assertion `_ sdk.ResourceWithUpdate = Resource{}` checks the same value type the service registers. The [Update method][impl-typed-crud] handles both changes. Under [IMPL-SCHEMA-020], even one supported direction of a [conditional replacement][impl-replacement] needs an Update path.

**Replacement only.** In a different identity-enabled resource, suppose `name` is the only argument and `endpoint` is computed-only. Keep the identity declaration and Create, Read and Delete. There is no Update method or Update assertion:

```go
var _ sdk.ResourceWithIdentity = Resource{}

func (r Resource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validate.ServiceName,
        },
    }
}
```

**Existing pointer receiver.** Suppose an existing `item` package implements `Update()` only on `*Resource`. Its only mutable argument is an `Optional` + `Computed` mode. Omission can retain `Standard`, but changing it explicitly to `Premium` plans an in-place update. The service registers the pointer:

```go
func (Registration) Resources() []sdk.Resource {
    return []sdk.Resource{&item.Resource{}}
}
```

Registering `item.Resource{}` instead can still compile when the base methods use value receivers. Even `var _ sdk.ResourceWithUpdate = (*Resource)(nil)` would still pass in the resource package, but the wrapper would not install Update for that value. The SDK can accept this schema and then reject the `Premium` apply. Conversely, under [IMPL-WF-001A] the correctly registered pointer works without an explicit assertion.

<a name="impl-update-inputs"></a>

#### Decoding typed Update inputs

**Direct decode.** The [typed Update][impl-typed-crud] decodes the full resource model and uses `model.Enabled` and `model.Tags` for the corresponding changes. Under [IMPL-WF-001C], checking a decode and then reading both ordinary values again with `Get` would discard the result.

**Shared partial model.** Two resources have different Create inputs but share these mutable settings. Their full models still describe their respective resources. The existing Update helper needs only the planned tier and enabled flag:

```go
type SettingsUpdateModel struct {
    Tier    string `tfschema:"tier"`
    Enabled bool   `tfschema:"enabled"`
}

func updateInputs(metadata sdk.ResourceMetaData) (SettingsUpdateModel, error) {
    var model SettingsUpdateModel
    if err := metadata.Decode(&model); err != nil {
        return SettingsUpdateModel{}, fmt.Errorf("decoding: %+v", err)
    }
    return model, nil
}
```

**Transition check.** Here the caller has already parsed the ID and checked the GET. Only the transition from `Basic` to `Premium` needs a prerequisite check. `GetChange` supplies the previous tier, not the value to send. The caller stops on a decode error before using even the first field:

```go
model, err := updateInputs(metadata)
if err != nil {
    return err
}
d := metadata.ResourceData
if d.HasChange("tier") {
    previous, _ := d.GetChange("tier")
    if previous == "Basic" && model.Tier == "Premium" {
        if err := checkUpgrade(ctx, *id); err != nil {
            return err
        }
    }
    payload.Tier = model.Tier
}
if d.HasChange("enabled") {
    payload.Enabled = pointer.To(model.Enabled)
}
if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
    return fmt.Errorf("updating %s: %+v", id, err)
}
return nil
```

Changing both settings to `Premium` and `false` sends both values. Changing only `enabled` preserves the tier from GET. Neither caller needs a second decode.

**Mixed inputs.** In a conversion that also updates identity, keep the existing raw expander inside its own change check before the PUT. The ordinary settings still come from the model:

```go
if d.HasChange("identity") {
    value, err := identity.ExpandSystemAndUserAssignedMap(d.Get("identity").([]any))
    if err != nil {
        return fmt.Errorf("expanding `identity`: %+v", err)
    }
    payload.Identity = value
}
```

For a [write-only rotation][schema-write-only], the version change controls the separate getter. Do not put the secret in the model.

<a name="impl-update-changes"></a>

#### Preserving unchanged properties on Update

In the [typed CRUD example][impl-typed-crud], Create builds a new object. Update starts with the retrieved object. Both can use the same client operation and [shared expanders][impl-helpers] without sharing the decision to write a field.

**Grouped request, independent changes.** Under [IMPL-PATCH-002], suppose a settings PUT requires both `owner` and `size`. Other changes use a different operation. After decoding `model` and parsing the saved ID, Update can skip the settings request unless at least one of its fields changed:

```go
d := metadata.ResourceData
if d.HasChanges("owner", "size") {
    existing, err := client.Get(ctx, *id)
    if err != nil {
        return fmt.Errorf("retrieving %s: %+v", id, err)
    }
    payload := existing.Model
    if payload == nil {
        return fmt.Errorf("retrieving %s: `model` was nil", id)
    }
    if d.HasChange("owner") {
        payload.Owner = model.Owner
    }
    if d.HasChange("size") {
        payload.Size = model.Size
    }
    if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
        return fmt.Errorf("updating %s: %+v", id, err)
    }
}
```

With `ignore_changes = [owner]`, Terraform can plan only a size change. Suppose the decoded owner is `external` but the GET now returns `latest`. Assigning both model fields inside `HasChanges` would restore `external`. The two independent checks send `latest` with the new size. If both changes are planned, both assignments run. Without `ignore_changes`, a planned correction of external drift is a real change too.

**Only one possible trigger.** If `size` is the only change that can reach Update, the assignment after the checked GET can be unconditional. Adding another mutable input requires revisiting that assumption:

```go
payload.Size = model.Size
if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
    return fmt.Errorf("updating %s: %+v", id, err)
}
```

**Existing operation-only resource.** Suppose both callbacks select the active target by performing the same swap. The target is the only in-place change, there is no separate object to update, and neither path performs a create-only import check or initialization. In that case the following existing delegation is not a combined object writer:

```go
func (r Resource) Update() sdk.ResourceFunc {
    return r.Create()
}
```

<a name="impl-update-sequence"></a>

#### Applying several changes in one plan

Under [IMPL-PATCH-002], follow the effective changes through **all** requests. Check [when each write completes][impl-update-completion] before starting dependent work. These independent typed Update excerpts start after decoding `model` and checking the GET. Each `payload` is the current writable model.

**Ordered writes.** Suppose `size` and `enabled` are the only mutable fields. PUT requires both but can change only one at a time. When both change, the size operation must finish first. It preserves `enabled` and stores the requested size unchanged.

```go
d := metadata.ResourceData
if d.HasChange("size") {
    payload.Size = model.Size
    if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
        return fmt.Errorf("resizing %s: %+v", id, err)
    }
}
if !d.HasChange("enabled") {
    return nil
}
payload.Enabled = model.Enabled
if err := client.CreateOrUpdateThenPoll(ctx, *id, payload); err != nil {
    return fmt.Errorf("updating `enabled` for %s: %+v", id, err)
}
return nil
```

For `small, true` to `large, false`, the requests send `large, true` then `large, false`. Returning success after resizing would skip the second change. Rebuilding the second PUT from the original GET would restore `small`. Here the updated payload suffices.

**When the first write changes a required value.** Suppose importing a definition changes `owner` from `team-a` to `team-b` and leaves `size` at `medium`. The plan still requires `size = large`. After the import completes, use the [separate PUT model][impl-update-payload] to send `team-b, large`. Copying the old owner would undo the import's ownership change. Sending the imported size would skip the planned resize.

If the completed import response supplies the current owner, use it without another GET. Otherwise, retrieve the updated object. Return an error before the PUT if the GET fails, the model or its properties are missing, or `owner` is empty.

**Switching conflicting inputs.** Suppose `primary` and `secondary` have reciprocal `ConflictsWith`. Both are optional strings without defaults. This PUT accepts `""` to clear either one. Switching from `primary` to `secondary` changes both keys, so both assignments run before the common PUT:

```go
if metadata.ResourceData.HasChange("primary") {
    payload.Primary = pointer.To(model.Primary)
}
if metadata.ResourceData.HasChange("secondary") {
    payload.Secondary = pointer.To(model.Secondary)
}
```

**A valid alternative branch.** In another resource, a layout change requires recreating an inline child. Its creation helper takes the full planned child, including `protocol`. A protocol-only change uses the existing child. Neither path skips other work in the parent Update.

```go
d := metadata.ResourceData
if d.HasChange("layout") {
    if err := recreateChildThenPoll(ctx, *id, model.Layout, model.Protocol); err != nil {
        return fmt.Errorf("recreating child of %s: %+v", id, err)
    }
} else if d.HasChange("protocol") {
    if err := updateChildProtocolThenPoll(ctx, *id, model.Protocol); err != nil {
        return fmt.Errorf("updating child protocol for %s: %+v", id, err)
    }
}
```

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001A]: ../../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c

<!-- Cross-Document Section Anchors -->

[impl-helpers]: ./implementation-guide.md#impl-helpers
[impl-replacement]: ./implementation-diff.md#impl-replacement
[impl-resource-package]: ./implementation-guide.md#impl-resource-package
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-update-completion]: ./implementation-update-results.md#impl-update-completion
[impl-update-payload]: ./implementation-update-results.md#impl-update-payload
[schema-write-only]: ./schema-secrets.md#schema-write-only

<!-- IMPLEMENTATION-UPDATE-EOF -->
