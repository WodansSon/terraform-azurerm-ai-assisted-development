# Resource IDs and parser selection

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-IDS-EOF` as the final marker. Stop if either check fails.

<a name="impl-ids"></a>

### Resource ID Management

The [typed CRUD example][impl-typed-crud] builds the ID from the [Create target][impl-create-scope] and parses canonical state in Read. The client takes a typed ID in `client.Get(ctx, *id)`. An ID returned by that call needs case-insensitive parsing even when it represents the same type ([IMPL-SCHEMA-006]).

For example, suppose the same resource also exposes a linked object of its own type. In Read, `metadata.ResourceData.Id()` is canonical Terraform state, while `props.LinkedResourceId` came from Azure. Keep the two IDs separate:

```go
id, err := servicenametype.ParseServiceNameID(metadata.ResourceData.Id())
if err != nil {
	return err
}
```

After the successful GET and nil checks, with a fresh state model:

```go
if props.LinkedResourceId != nil {
	linked, err := servicenametype.ParseServiceNameIDInsensitively(*props.LinkedResourceId)
	if err != nil {
		return err
	}
	state.LinkedResourceId = linked.ID()
}
if err := pluginsdk.SetResourceIdentityData(metadata.ResourceData, id); err != nil {
	return err
}
return metadata.Encode(&state)
```

Here `linked` supplies an attribute, not the managed object's identity. In a [List result][service-plan-list], the object's own ID comes from Azure. Parse it insensitively, report a parse error through the result diagnostic, and use the resulting typed ID for both `meta.SetID(id)` and the shared flattener. There is no need to parse an unused copy of an ID just because the response includes one.

For example, this [SDK response model][diagnostic-settings-model] has an optional `StorageAccountId *string`. In a fresh state model where absence maps to an empty string:

```go
if props != nil && props.StorageAccountId != nil {
	id, err := commonids.ParseStorageAccountIDInsensitively(*props.StorageAccountId)
	if err != nil {
		return err
	}
	state.StorageAccountId = id.ID()
}
```

Here a nil pointer means absent. A present but malformed ID returns an error. For a scoped response ID, parsing the outer ID can leave `Scope` as a raw string. That scope also came from Azure: use the matching case-insensitive typed parser before writing its `.ID()` to state.

<a name="impl-id-parsers"></a>

### Resource ID Parser Precedence

- Prefer resource-specific parsers and validators from `hashicorp/go-azure-sdk` when the SDK package already exposes them for the target resource.
- Use `hashicorp/go-azure-helpers/resourcemanager/commonids` for shared cross-service IDs and composite IDs joined with `|`.
- Use provider-generated legacy parse and validate helpers only when neither `go-azure-sdk` nor `commonids` currently support the ID shape.

For the same ID supplied as an argument, use `commonids.ValidateStorageAccountID` in the schema and the ordinary parser when building the request:

```go
id, err := commonids.ParseStorageAccountID(config.StorageAccountId)
if err != nil {
	return err
}
request.StorageAccountId = pointer.To(id.ID())
```

This assumes a required argument and a `*string` request field. The [two helpers][storage-account-id] return the same ID type. Only the response example accepts `/resourcegroups/` and emits `/resourceGroups/` without changing the group name.

For import, follow the registered validator or custom importer. Do not retry rejected input with the response parser. Repair [known legacy state casing][migration-state] in the upgrader, not by changing which IDs users can supply.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006]: ../../rules/implementation/IMPL-SCHEMA-006.md#impl-schema-006

<!-- Cross-Document Section Anchors -->

[impl-create-scope]: ./implementation-create.md#impl-create-scope
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[migration-state]: ./migration-guide.md#migration-state

<!-- External Sources and Examples -->

[diagnostic-settings-model]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/insights/2021-05-01-preview/diagnosticsettings/model_diagnosticsettings.go
[service-plan-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/list.go#L75
[storage-account-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/storage_account.go

<!-- IMPLEMENTATION-IDS-EOF -->
