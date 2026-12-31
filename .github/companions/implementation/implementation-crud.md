# Typed managed resource lifecycle

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-CRUD-EOF` as the final marker. Stop if either check fails.

<a name="impl-typed-crud"></a>

### Typed CRUD Operations Pattern

These are methods of the [packaged typed resource][impl-typed-resource]. `serviceclient` and `servicenametype` stand for the service client and generated resource SDK in the target checkout. The illustrative API accepts a string location, pointer-valued properties and a pointer to a map of string tags; check the real client's shapes before adapting these bodies.

**Create:** `r_create.go` on `Resource`. Set the [Create timeout][impl-create-timeout] and decode the [Create inputs][impl-create-inputs] before building the ID and request. The upsert could overwrite an existing object, so check the same ID first. Here the GET serves [only the import check][impl-import-checks] under [IMPL-WF-002B]. This operation is asynchronous and the resource has default Resource Identity. See [other Create paths][impl-callback-identity] under [IMPL-WF-002C].

```go
func (r Resource) Create() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient
            subscriptionId := account.From(metadata.Client).SubscriptionId

            var model ServiceNameResourceModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }

            id := servicenametype.NewServiceNameID(subscriptionId, model.ResourceGroup, model.Name)

            if !features.From(metadata.Client).SkipImportCheckOnCreateAndAllowOverwritingExistingResources {
                existing, err := client.Get(ctx, id)
                if err != nil && !response.WasNotFound(existing.HttpResponse) {
                    return fmt.Errorf("checking for presence of existing %s: %+v", id, err)
                }

                if !response.WasNotFound(existing.HttpResponse) {
                    return metadata.ResourceRequiresImport(r.ResourceType(), id)
                }
            }

            properties := servicenametype.Resource{
                Location: location.Normalize(model.Location),
                Properties: &servicenametype.ResourceProperties{
                    Enabled: pointer.To(model.Enabled),
                },
                Tags: &model.Tags,
            }

            if err := client.CreateOrUpdateCallbackThenPoll(ctx, id, properties, metadata.SetIDAndIdentityCallback(&id)); err != nil {
                return fmt.Errorf("creating %s: %+v", id, err)
            }

            metadata.SetID(id)
            return pluginsdk.SetResourceIdentityData(metadata.ResourceData, &id)
        },
    }
}
```

**Read:** `r_read.go` on `Resource`. Declare the [Read timeout][impl-read-timeout] on the function and pass `ctx` to the GET. Here the GET targets the managed object itself and a 404 confirms its absence. For other [Read outcomes][impl-read-absence], check what the operation retrieves. The ID and response supply every field here, so the [fresh state model][impl-read-state] needs no decode. If a list resource also needs the state mapping, keep that mapping in a shared flatten helper.

```go
func (r Resource) Read() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 5 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient

            id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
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

            model := resp.Model
            if model == nil {
                return fmt.Errorf("retrieving %s: `model` was nil", id)
            }

            state := ServiceNameResourceModel{
                Name:          id.ServiceName,
                ResourceGroup: id.ResourceGroupName,
                Location:      location.Normalize(model.Location),
                Tags:          pointer.From(model.Tags),
            }

            if props := model.Properties; props != nil {
                state.Enabled = pointer.From(props.Enabled)
                state.Endpoint = pointer.From(props.Endpoint)
            }

            if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
                return err
            }
            return metadata.Encode(&state)
        },
    }
}
```

**Update:** `r_update.go` on `Resource`. Declare the [Update timeout][impl-update-timeout] and decode the [Update inputs][impl-update-inputs] for this operation. The default under [IMPL-PATCH-002] is a read-modify-write PUT. Here absent `Properties` means no feature settings exist. A tags-only edit can leave it absent; changing `enabled` can initialize it without losing a sibling. The API rejects the read-only `Endpoint`, accepts `false` to disable the feature and an empty map to clear tags. Contrast [required existing values and request stubs][impl-update-payload].

```go
func (r Resource) Update() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient
            id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
            if err != nil {
                return err
            }
            var model ServiceNameResourceModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }
            existing, err := client.Get(ctx, *id)
            if err != nil {
                return fmt.Errorf("retrieving %s: %+v", *id, err)
            }
            payload := existing.Model
            if payload == nil {
                return fmt.Errorf("retrieving %s: `model` was nil", *id)
            }
            if payload.Properties != nil {
                payload.Properties.Endpoint = nil
            }
            if metadata.ResourceData.HasChange("enabled") {
                if payload.Properties == nil {
                    payload.Properties = &servicenametype.ResourceProperties{}
                }
                payload.Properties.Enabled = pointer.To(model.Enabled)
            }
            if metadata.ResourceData.HasChange("tags") {
                tags := model.Tags
                if tags == nil {
                    tags = map[string]string{}
                }
                payload.Tags = &tags
            }
            if err := client.CreateOrUpdateThenPoll(ctx, *id, *payload); err != nil {
                return fmt.Errorf("updating %s: %+v", id, err)
            }
            return nil
        },
    }
}
```

**Delete:** `r_delete.go` on `Resource`. Declare the [Delete timeout][impl-delete-timeout]. Here the resource owns the object itself and deletion is asynchronous. Compare [other Delete responsibilities][impl-delete].

```go
func (r Resource) Delete() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            client := serviceclient.From(metadata.Client).ResourceClient
            id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
            if err != nil {
                return err
            }
            if err := client.DeleteThenPoll(ctx, *id); err != nil {
                return fmt.Errorf("deleting %s: %+v", id, err)
            }
            return nil
        },
    }
}
```

**Acceptance coverage:** The [basic and import test pattern][tests-import-step] for `azurerm_service_name` normally belongs in `resources/service_name/resource_test.go` (`package service_name_test`). Check for a [shared sequential suite][tests-sequential] before placing tests. For the `enabled` change, extend coverage for the configuration transition in the existing resource suite, not in list query tests.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-WF-002B]: ../../rules/implementation/IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002C]: ../../rules/implementation/IMPL-WF-002C.md#impl-wf-002c

<!-- Cross-Document Section Anchors -->

[impl-callback-identity]: ./implementation-handoff.md#impl-callback-identity
[impl-create-inputs]: ./implementation-create.md#impl-create-inputs
[impl-create-timeout]: ./implementation-deadlines.md#impl-create-timeout
[impl-delete]: ./implementation-delete.md#impl-delete
[impl-delete-timeout]: ./implementation-deadlines.md#impl-delete-timeout
[impl-import-checks]: ./implementation-create.md#impl-import-checks
[impl-read-absence]: ./implementation-read.md#impl-read-absence
[impl-read-state]: ./implementation-read.md#impl-read-state
[impl-read-timeout]: ./implementation-deadlines.md#impl-read-timeout
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[impl-update-inputs]: ./implementation-update.md#impl-update-inputs
[impl-update-payload]: ./implementation-update-results.md#impl-update-payload
[impl-update-timeout]: ./implementation-deadlines.md#impl-update-timeout
[tests-import-step]: ../testing/testing-import.md#tests-import-step
[tests-sequential]: ../testing/testing-sequential.md#tests-sequential

<!-- IMPLEMENTATION-CRUD-EOF -->
