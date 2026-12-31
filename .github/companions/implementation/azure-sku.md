# SKU request and Read mappings

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `AZURE-SKU-EOF` as the final marker. Stop if either check fails.

<a name="azure-sku"></a>

## SKU request and Read mappings

These fragments match the [four schemas and Terraform configurations][schema-sku] under [IMPL-SCHEMA-015]. They use illustrative SDK types. The write fragments run after a successful `metadata.Decode(&model)`. Read uses the checked GET result `remote` and a fresh `state` before `return metadata.Encode(&state)`. Only SKU fields are shown.

### Fixed SKU

Create supplies both required members. Read has no Terraform SKU field to populate.

```go
payload.Sku = &serviceapi.Sku{
    Name: "Standard",
    Tier: "Standard",
}
```

### One configurable plan

```go
type PlanModel struct {
    Sku       string `tfschema:"sku"`
    SkuFamily string `tfschema:"sku_family"`
}
```

Create sends the name only. The service determines the family.

```go
payload.Sku = &serviceapi.Sku{Name: model.Sku}
```

Read requires the name. Here a missing optional family means the service no longer reports it.

```go
if remote.Sku == nil || remote.Sku.Name == "" {
    return errors.New("reading `sku`: missing name")
}
state.Sku = remote.Sku.Name
state.SkuFamily = pointer.From(remote.Sku.Family)
```

**One choice writes two fields.** In a different service, a [single `sku` argument][sku-choice-schema] selects `Basic`, `Standard` or `Premium`. The tier follows the name, so it is not a second input. Both [Create][sku-choice-create] and a [planned SKU change][sku-choice-update] use this mapping:

```go
payload.Sku = &serviceapi.Sku{
    Name: model.Sku,
    Tier: model.Sku,
}
```

Choosing `Standard` produces the same request fields as the fixed SKU above. Changing to `Premium` must send `{"name":"Premium","tier":"Premium"}` in `sku`. Check both serialized fields: [Read][sku-choice-read] restores `sku` from the returned tier here, so a clean plan can hide a stale name. Unlike the derived tier, a capacity the user can change independently counts as another input even when it has a default.

### Independently configurable name and capacity

The required singleton decodes to a slice. This service returns both values even when capacity was defaulted. A missing response member is not evidence of the default.

```go
type PoolModel struct {
    Sku []SkuModel `tfschema:"sku"`
}

type SkuModel struct {
    Name     string `tfschema:"name"`
    Capacity int64  `tfschema:"capacity"`
}

func expandSku(input []SkuModel) (*serviceapi.Sku, error) {
    if len(input) != 1 {
        return nil, errors.New("expanding `sku`: expected one block")
    }
    return &serviceapi.Sku{
        Name:     input[0].Name,
        Capacity: pointer.To(input[0].Capacity),
    }, nil
}

func flattenSku(input *serviceapi.Sku) ([]SkuModel, error) {
    if input == nil || input.Name == "" || input.Capacity == nil {
        return nil, errors.New("reading `sku`: missing name or capacity")
    }
    return []SkuModel{{
        Name:     input.Name,
        Capacity: pointer.From(input.Capacity),
    }}, nil
}
```

Create and a [selected SKU update][azure-update-method] use the same expander. Here the two fields make up the entire writable SKU.

```go
sku, err := expandSku(model.Sku)
if err != nil {
    return err
}
payload.Sku = sku
```

Read and a List item with the same response shape share the flattener:

```go
sku, err := flattenSku(remote.Sku)
if err != nil {
    return err
}
state.Sku = sku
```

### Compatibility exception

In the existing resource, the two fields occupy separate public paths. The SDK object does not require changing those paths.

```go
type ExtendedModel struct {
    Sku      string `tfschema:"sku"`
    Capacity int64  `tfschema:"capacity"`
}
```

Create uses the decoded capacity, including the verified default of `1` for old configurations:

```go
payload.Sku = &serviceapi.Sku{
    Name:     model.Sku,
    Capacity: pointer.To(model.Capacity),
}
```

Read writes both top-level values:

```go
if remote.Sku == nil || remote.Sku.Name == "" || remote.Sku.Capacity == nil {
    return errors.New("reading `sku`: missing name or capacity")
}
state.Sku = remote.Sku.Name
state.Capacity = pointer.From(remote.Sku.Capacity)
```

---

<!-- Contract Rule References -->

[IMPL-SCHEMA-015]: ../../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015

<!-- Cross-Document Section Anchors -->

[azure-update-method]: ./azure-patterns.md#azure-update-method
[schema-sku]: ./schema-sku.md#schema-sku

<!-- External Sources and Examples -->

[sku-choice-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_create.go#L80-L85
[sku-choice-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_read.go#L51-L63
[sku-choice-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_schema.go#L29-L38
[sku-choice-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry/r_read.go#L155-L171

<!-- AZURE-SKU-EOF -->
