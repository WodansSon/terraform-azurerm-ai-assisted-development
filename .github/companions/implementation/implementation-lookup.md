# Typed data source layout, timeout, inputs and target

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-LOOKUP-EOF` as the final marker. Stop if either check fails.

<a name="impl-data-sources"></a>

### Typed data source placement

For [IMPL-WF-001B], suppose a service adds two typed lookups. `azurerm_service_name` already has a [managed resource package][impl-resource-package]. `azurerm_service_names` is a standalone data source. Both register through the service's `DataSources()`:

```text
internal/services/service/
  registration.go                 DataSources(): service_name.DataSource{}, service_names.DataSource{}
  resources/service_name/
    resource.go                   existing managed resource
    data_source.go                package service_name
    data_source_test.go           package service_name_test
  resources/service_names/
    data_source.go                package service_names
    data_source_test.go           package service_names_test
```

The standalone lookup needs no `resource.go`. Placing that new lookup in `service/service_names_data_source.go` would use the wrong layout. An [existing flat lookup][impl-flat-resources] does not prevent adding a new packaged lookup.

<a name="impl-data-source-timeout"></a>

### Declaring a typed data source timeout

Under [IMPL-WF-007C], an ordinary new lookup declares its default on `Read` and passes the supplied `ctx` into the [lookup requests][impl-data-source-lookup]:

```go
func (d DataSource) Read() sdk.ResourceFunc {
	return sdk.ResourceFunc{
		Timeout: 5 * time.Minute,
		Func:    d.read,
	}
}
```

For an existing lookup that delegates to a factory returning `sdk.ResourceFunc{Timeout: 10 * time.Minute, Func: d.read}`, keep the ten minutes when moving the callback. The [managed Read limit][impl-read-timeout] does not apply. Returning only `sdk.ResourceFunc{Func: d.read}` would lose the default even if a test lookup still succeeded.

**Bounded prerequisite.** Suppose the service requires an access check with a separate one-minute limit. In `d.read`, after parsing `parentID`, insert this before the [complete list request][impl-data-source-lookup]:

```go
checkCtx, cancel := context.WithTimeout(ctx, time.Minute)
err = client.CheckAccess(checkCtx, parentID)
cancel()
if err != nil {
	return fmt.Errorf("checking access to %s: %+v", parentID, err)
}
```

With 40 seconds left on entry, the check gets at most 40 seconds. `client.ListByParentComplete(ctx, parentID)` uses the original context for all pages, not the released child. With a longer caller budget, restarting a five-minute timer for the lookup could cut it short. Copying the deadline onto `context.Background()` would let a retry continue after cancellation.

<a name="impl-data-source-inputs"></a>

### Decoding typed data source inputs

Under [IMPL-WF-001C], start with the data source's own `Arguments()` and `Attributes()`. In this example `name` and `resource_group_name` select the object. Only `location` and `setting` are exported. The managed resource also supports `tags` and `sku`, but neither belongs in this lookup.

```go
type ServiceNameDataSourceModel struct {
	Name          string `tfschema:"name"`
	ResourceGroup string `tfschema:"resource_group_name"`
	Location      string `tfschema:"location"`
	Setting       string `tfschema:"setting"`
}

func (DataSource) ModelObject() any {
	return &ServiceNameDataSourceModel{}
}
```

**Direct lookup.** Start the [required target example][impl-data-source-lookup] with this code in the Read callback.

```go
var state ServiceNameDataSourceModel
if err := metadata.Decode(&state); err != nil {
	return fmt.Errorf("decoding: %+v", err)
}
subscriptionId := account.From(metadata.Client).SubscriptionId
id := servicenametype.NewServiceNameID(subscriptionId, state.ResourceGroup, state.Name)
```

`state.Location` is empty at this point because it is an output. The GET supplies it before `metadata.Encode`. By contrast, a tag of `resource_group` instead of `resource_group_name` can leave the configured group unread without a decode error. Check the resulting ID, not just the call to `Decode`.

**Shared selection after enumeration.** Two lookups list the same provider-scoped items independently of their filters. Each delegates selection after checking the complete list response. Both default `include_disabled` to `true`. Their required scope keys differ, but both use `commonids.ValidateResourceGroupID`. Only the caller-selected key needs direct access.

Here each `item.Scope` is a resource group ARM ID from Azure. Use the [parser for each source][impl-ids] under [IMPL-SCHEMA-006]. Compare canonical IDs so `/resourcegroups/DevEast` matches `/resourceGroups/DevEast` in the same subscription without changing the name.

```go
type LookupFilter struct {
	IncludeDisabled bool `tfschema:"include_disabled"`
}

func matchingNames(metadata sdk.ResourceMetaData, scopeKey string, items []serviceapi.Item) (*commonids.ResourceGroupId, []string, error) {
	var filter LookupFilter
	if err := metadata.Decode(&filter); err != nil {
		return nil, nil, fmt.Errorf("decoding: %+v", err)
	}
	parentID, err := commonids.ParseResourceGroupID(metadata.ResourceData.Get(scopeKey).(string))
	if err != nil {
		return nil, nil, err
	}
	scope := parentID.ID()
	names := make([]string, 0)
	for _, item := range items {
		group, err := commonids.ParseResourceGroupIDInsensitively(item.Scope)
		if err != nil {
			return nil, nil, err
		}
		if group.ID() == scope && (filter.IncludeDisabled || item.Enabled) {
			names = append(names, item.Name)
		}
	}
	return parentID, names, nil
}
```

This caller uses `parent_id` and publishes the same parsed parent even for a valid empty result. An explicit `false` excludes disabled items. A malformed scope stops the lookup before either write, even after a match. The partial filter model needs no `names` field because the caller writes it directly.

```go
parentID, names, err := matchingNames(metadata, "parent_id", result.Items)
if err != nil {
	return err
}
metadata.SetID(parentID)
if err := metadata.ResourceData.Set("names", names); err != nil {
	return fmt.Errorf("setting `names`: %+v", err)
}
return nil
```

**No lookup arguments.** A separate data source returns the current subscription from the configured provider. Its `ModelObject()` returns `&CurrentSubscriptionModel{}`. There is no input to decode.

```go
type CurrentSubscriptionModel struct {
	SubscriptionID string `tfschema:"subscription_id"`
}

func readCurrentSubscription(ctx context.Context, metadata sdk.ResourceMetaData) error {
	state := CurrentSubscriptionModel{SubscriptionID: account.From(metadata.Client).SubscriptionId}
	metadata.SetID(commonids.NewSubscriptionID(state.SubscriptionID))
	return metadata.Encode(&state)
}
```

<a name="impl-data-source-scope"></a>

### Choosing the typed data source target

Under [IMPL-SCHEMA-006A], start with what the caller asked to find. In the [direct lookup above][impl-data-source-inputs], the group and name identify an object in the provider subscription. The following alternatives start after decoding. Use the matching [input validator and parser][impl-ids] for each configured ARM ID.

**Full target ID.** Here `item_id` identifies the object itself. Its schema uses `serviceapi.ValidateItemID`. Pass the parsed value to the [required target GET][impl-data-source-lookup] rather than rebuilding it with the provider subscription:

```go
target, err := serviceapi.ParseItemID(state.ItemId)
if err != nil {
	return err
}
id := *target
```

**Child selected under a parent.** Here `parent_id` uses `serviceapi.ValidateParentID`. The service lists children under that parent. Use the following prefix for the [required match example][impl-data-source-lookup]:

```go
parent, err := serviceapi.ParseParentID(state.ParentId)
if err != nil {
	return err
}
parentID := *parent
id := serviceapi.NewChildID(parent.SubscriptionId, parent.ResourceGroupName, parent.ParentName, state.Name)
```

With provider A and an accepted parent in B, both `ListByParentComplete(ctx, parentID)` and the matching child's ID refer to B. Listing in A can return a namesake or a false miss. A direct child GET uses the same `id`. If the service calls the child key `subscription_id`, it still supplies only the final segment:

```go
id := serviceapi.NewChildID(parent.SubscriptionId, parent.ResourceGroupName, parent.ParentName, state.SubscriptionId)
```

**Other scopes.** Reuse the [worked target selection examples][impl-create-scope] for a verified restriction, a supported override, a separate link or a management group. Apply the restriction check before the lookup. An override selects the target only when the lookup defines it that way. A linked ID identifies the related object, not the primary target. The management group ID needs no subscription. None of these lookups needs a managed import check.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006]: ../../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006A]: ../../rules/implementation/IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-WF-001B]: ../../rules/implementation/IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-007C]: ../../rules/implementation/IMPL-WF-007C.md#impl-wf-007c

<!-- Internal Section Anchors -->

[impl-data-source-inputs]: #impl-data-source-inputs

<!-- Cross-Document Section Anchors -->

[impl-create-scope]: ./implementation-create.md#impl-create-scope
[impl-data-source-lookup]: ./implementation-lookup-results.md#impl-data-source-lookup
[impl-flat-resources]: ./implementation-guide.md#impl-flat-resources
[impl-ids]: ./implementation-ids.md#impl-ids
[impl-read-timeout]: ./implementation-deadlines.md#impl-read-timeout
[impl-resource-package]: ./implementation-guide.md#impl-resource-package

<!-- IMPLEMENTATION-LOOKUP-EOF -->
