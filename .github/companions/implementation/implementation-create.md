# Typed Create inputs, target and import checks

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-CREATE-EOF` as the final marker. Stop if either check fails.

<a name="impl-create-inputs"></a>

### Decoding typed Create inputs

For a new managed resource or an explicit conversion to the Typed SDK, pair the [tagged model and `ModelObject()`][impl-resource-package] with the [Create method][impl-typed-crud] under [IMPL-WF-001C]. The method returns on a decode failure and uses `model.Name` in the ID and `model.Enabled` in the payload, including `false`. Declaring the model for Read or decoding it and ignoring the result would not do that.

**Shared Create.** Two resources use different required scope keys. Each resource's full model includes its own scope. The shared helper decodes the common fields and reads only the scope by the key supplied by the caller:

```go
type CommonCreateModel struct {
	Name    string `tfschema:"name"`
	Enabled bool   `tfschema:"enabled"`
}

func createInputs(metadata sdk.ResourceMetaData, scopeKey string) (CommonCreateModel, string, error) {
	var model CommonCreateModel
	if err := metadata.Decode(&model); err != nil {
		return CommonCreateModel{}, "", fmt.Errorf("decoding: %+v", err)
	}

	return model, metadata.ResourceData.Get(scopeKey).(string), nil
}
```

In the Create callback for the resource with `parent_id`, parse the selected parent and pass its canonical scope to the generated constructor. The other caller supplies its own schema key and uses the matching parser. Neither repeats the decode:

```go
model, scope, err := createInputs(metadata, "parent_id")
if err != nil {
	return err
}
parent, err := serviceapi.ParseParentID(scope)
if err != nil {
	return err
}
id := serviceapi.NewScopedItemID(parent.ID(), model.Name)
properties := serviceapi.ItemProperties{Enabled: pointer.To(model.Enabled)}
```

**Existing raw expander.** In a conversion where the identity helper expects a Plugin SDK list and the request accepts its result, keep that input outside the decoded model. Here `properties` already contains the ordinary model fields:

```go
identityValue, err := identity.ExpandLegacySystemAndUserAssignedMap(metadata.ResourceData.Get("identity").([]any))
if err != nil {
	return fmt.Errorf("expanding identity: %+v", err)
}
properties.Identity = identityValue
```

**Write-only input.** For a `*string` request field with an optional [write-only alternative][schema-write-only], the ordinary password has already been mapped if configured. A null write-only value leaves it intact. Create does not wait for a version change:

```go
value, err := pluginsdk.GetWriteOnly(metadata.ResourceData, "password_wo", cty.String)
if err != nil {
	return err
}
if !value.IsNull() {
	properties.Password = pointer.To(value.AsString())
}
```

<a name="impl-create-presence"></a>

### Preserving optional values in Create

**Effective values.** In the [typed Create][impl-typed-crud], `enabled` defaults to `false`, so `pointer.To(model.Enabled)` correctly sends `false` even on omission. For a required integer `count` that accepts zero and an optional `size` validated with `IntAtLeast(1)` and no default, the assignments differ:

```go
properties.Count = pointer.To(model.Count)
if model.Size != 0 {
	properties.Size = pointer.To(model.Size)
}
```

**Presence matters.** In this separate example, omission lets the service choose, but `false` disables a feature and `0` disables retries. Both top-level arguments are optional without schema defaults. After [decoding][impl-create-inputs], the root object and both field values are known at apply time. Under [IMPL-SCHEMA-001], check presence separately for each key:

```go
if !pluginsdk.IsExplicitlyNullInConfig(metadata.ResourceData, "enabled") {
	properties.Enabled = pointer.To(model.Enabled)
}
if !pluginsdk.IsExplicitlyNullInConfig(metadata.ResourceData, "retry_limit") {
	properties.RetryLimit = pointer.To(model.RetryLimit)
}
```

For a fresh request with `*bool` and `*int64` fields tagged `omitempty` and standard JSON encoding:

| Configuration | Serialized properties |
| --- | --- |
| Both omitted or null | `{}` |
| Only `enabled = false` | `{"enabled":false}` |
| Only `retry_limit = 0` | `{"retryLimit":0}` |
| Both explicit | `{"enabled":false,"retryLimit":0}` |

Unconditional pointers would override the service on omission. Testing `model.Enabled` or `model.RetryLimit != 0` would drop explicit settings. Check the actual SDK marshaler. See [untyped and nested Create examples][azure-raw-config] when the input path differs.

<a name="impl-create-scope"></a>

### Choosing the Create target

Under [IMPL-SCHEMA-006A], start with the configured object, not the first subscription available to the client. These are alternative excerpts after decoding. `serviceapi` represents the target SDK. Use the [normal input parser][impl-ids] for configured ARM IDs.

**Provider scope and a separate link.** In the [ordinary Create][impl-typed-crud], the group and name identify the target within the provider subscription. Suppose the API also accepts a linked object in another subscription. Only the link property uses that object's ID:

```go
id := serviceapi.NewItemID(account.From(metadata.Client).SubscriptionId, model.ResourceGroup, model.Name)
linked, err := serviceapi.ParseLinkedID(model.LinkedId)
if err != nil {
	return err
}
properties.LinkedId = pointer.To(linked.ID())
```

**Configured parent.** Here `parent_id` supplies the subscription, group and parent name. Only the last segment comes from the child. For an SDK that takes a single scope string instead, see the [shared Create caller][impl-create-inputs].

```go
parent, err := serviceapi.ParseParentID(model.ParentId)
if err != nil {
	return err
}
id := serviceapi.NewChildID(parent.SubscriptionId, parent.ResourceGroupName, parent.ParentName, model.Name)
```

With provider A and an accepted parent in B, substituting A in the constructor redirects the child to A. The [import check][impl-import-checks], request and [persistence writes][impl-callback-identity] can all agree and still target the wrong child.

**Verified restriction.** Only if this operation requires the parent to be in the provider subscription, insert this check after parsing and before using the parent. Compare the subscription GUIDs, not the whole ARM IDs:

```go
if !strings.EqualFold(parent.SubscriptionId, account.From(metadata.Client).SubscriptionId) {
	return errors.New("`parent_id` must be in the provider subscription")
}
```

**Explicit target override.** This separate resource accepts an optional full subscription ARM ID. Omission selects the provider subscription. A malformed override returns an error rather than falling back:

```go
subscriptionId := account.From(metadata.Client).SubscriptionId
if model.SubscriptionId != "" {
	scope, err := commonids.ParseSubscriptionID(model.SubscriptionId)
	if err != nil {
		return err
	}
	subscriptionId = scope.SubscriptionId
}
id := serviceapi.NewItemID(subscriptionId, model.ResourceGroup, model.Name)
```

**Virtual resource.** Here the endpoint operates on the parent and the complete Terraform ID is the parent ID. Use this value in the [virtual identity example][impl-callback-identity], without inventing a child segment:

```go
parent, err := serviceapi.ParseParentID(model.ParentId)
if err != nil {
	return err
}
id := *parent
```

**No subscription segment.** The shared management group constructor takes the group identifier alone:

```go
id := commonids.NewManagementGroupID(model.GroupId)
```

<a name="impl-import-checks"></a>

### Import checks before Create

The [typed][impl-typed-crud] and [untyped][impl-untyped-resource] examples guard both the GET and the import error. With overwrite disabled, a target 404 permits creation. A 403 or transport error stops it. An existing object requires import before any write. The following examples apply [IMPL-WF-002B] when the lookup serves a different purpose or lives elsewhere.

**Shared check.** Suppose several typed resources use the same scoped client and ID type. Their existing helper checks the requested ID and returns the conflict for the calling Terraform type:

```go
func checkImportConflict(ctx context.Context, metadata sdk.ResourceMetaData, resourceType string, id servicenametype.ServiceNameId) error {
	if !features.From(metadata.Client).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
		client := serviceclient.From(metadata.Client).ResourceClient
		existing, err := client.Get(ctx, id)
		if err != nil && !response.WasNotFound(existing.HttpResponse) {
			return fmt.Errorf("checking for presence of existing %s: %+v", id, err)
		}
		if !response.WasNotFound(existing.HttpResponse) {
			return metadata.ResourceRequiresImport(resourceType, id)
		}
	}
	return nil
}
```

Replace the inline check in typed Create with this call before the write. A second GET would duplicate the helper's work:

```go
if err := checkImportConflict(ctx, metadata, r.ResourceType(), id); err != nil {
	return err
}
```

**Required parent read.** Here `id` identifies a link under `parentID`. With the parent lock held, the GET returns a fully writable model with a complete, case-sensitive `[]string` of link names. A missing parent is an error, not evidence that creation can proceed. Keep the GET in both modes and preserve unrelated links:

```go
parent, err := client.Get(ctx, parentID)
if err != nil {
	return fmt.Errorf("retrieving %s: %+v", parentID, err)
}
if parent.Model == nil || parent.Model.Properties == nil {
	return fmt.Errorf("retrieving %s: missing parent properties", parentID)
}

links := parent.Model.Properties.Links
if slices.Contains(links, id.LinkName) {
	if !features.From(metadata.Client).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
		return metadata.ResourceRequiresImport(r.ResourceType(), id)
	}
} else {
	parent.Model.Properties.Links = append(links, id.LinkName)
	if _, err := client.CreateOrUpdate(ctx, parentID, *parent.Model); err != nil {
		return fmt.Errorf("creating %s: %+v", id, err)
	}
}

metadata.SetID(id)
return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
```

**Verified exception.** In this API every parent starts with the setting and Delete restores its default. Rejecting an existing setting would reject every valid Create. This checkout uses a reasoned `AZR024` exception on the reported method. The synchronous PUT replaces the complete setting, not the parent:

```go
func (r Resource) Create() sdk.ResourceFunc { // azignore:AZR024 - every parent has this setting; Create changes its value
	return sdk.ResourceFunc{
		Timeout: 30 * time.Minute,
		Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
			var model SettingModel
			if err := metadata.Decode(&model); err != nil {
				return fmt.Errorf("decoding: %+v", err)
			}

			client := serviceclient.From(metadata.Client).SettingsClient
			id := servicenametype.NewSettingID(model.ParentID, model.Name)
			if _, err := client.CreateOrUpdate(ctx, id, servicenametype.Setting{Value: model.Value}); err != nil {
				return fmt.Errorf("setting %s: %+v", id, err)
			}

			metadata.SetID(id)
			return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
		},
	}
}
```

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-006A]: ../../rules/implementation/IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002B]: ../../rules/implementation/IMPL-WF-002B.md#impl-wf-002b

<!-- Internal Section Anchors -->

[impl-create-inputs]: #impl-create-inputs
[impl-import-checks]: #impl-import-checks

<!-- Cross-Document Section Anchors -->

[azure-raw-config]: ./azure-config.md#azure-raw-config
[impl-callback-identity]: ./implementation-handoff.md#impl-callback-identity
[impl-ids]: ./implementation-ids.md#impl-ids
[impl-resource-package]: ./implementation-guide.md#impl-resource-package
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource
[schema-write-only]: ./schema-secrets.md#schema-write-only

<!-- IMPLEMENTATION-CREATE-EOF -->
