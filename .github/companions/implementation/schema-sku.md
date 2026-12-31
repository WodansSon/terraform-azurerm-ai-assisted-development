# SKU configuration and schema shape

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-SKU-EOF` as the final marker. Stop if either check fails.

<a name="schema-sku"></a>

### SKU configuration

Under [IMPL-SCHEMA-015], compare these typed resources with their [Azure requests and Read mappings][azure-sku]. Each example has the same required `name` argument. After the first example, only the additional schema entries are shown.

#### Fixed SKU

The API requires `Standard` for both name and tier. Neither is a user choice. The resource already has a matching [name validator][schema-fields].

```go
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

```hcl
resource "azurerm_example_fixed" "example" {
  name = "example"
}
```

#### One configurable plan

Only the plan is writable. No SDK helper matches the three permitted values. These entries belong in `Arguments()` and `Attributes()`, respectively:

```go
"sku": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice([]string{
        "Standard_S1",
        "Standard_S2",
        "Premium_P1",
    }, false),
},
```

```go
"sku_family": {
    Type:     pluginsdk.TypeString,
    Computed: true,
},
```

```hcl
resource "azurerm_example_plan" "example" {
  name = "example"
  sku  = "Standard_S1"
}
```

#### Independently configurable name and capacity

This service accepts `Standard` or `Premium` and any capacity from 1 to 10, defaulting to 1. The default does not remove the user's choice.

```go
"sku": {
    Type:     pluginsdk.TypeList,
    Required: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "name": {
                Type:         pluginsdk.TypeString,
                Required:     true,
                ValidateFunc: validation.StringInSlice([]string{"Standard", "Premium"}, false),
            },
            "capacity": {
                Type:         pluginsdk.TypeInt,
                Optional:     true,
                Default:      1,
                ValidateFunc: validation.IntBetween(1, 10),
            },
        },
    },
},
```

```hcl
resource "azurerm_example_pool" "example" {
  name = "example"

  sku {
    name     = "Premium"
    capacity = 3
  }
}
```

#### Compatibility exception

This resource already accepts `sku = "Standard"`. Changing the string to a block would reject that configuration. Here the service previously allocated one unit, so omitting the new argument preserves the old result.

```go
"sku": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ValidateFunc: validation.StringInSlice([]string{"Standard", "Premium"}, false),
},
"capacity": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    Default:      1,
    ValidateFunc: validation.IntBetween(1, 10),
},
```

```hcl
resource "azurerm_example_extended" "example" {
  name     = "example"
  sku      = "Standard"
  capacity = 3
}
```

Removing `capacity` from this configuration still leaves a valid string argument. For a different exception involving service-confirmed expansion, see the [documented wrapper][azure-flatten-example].

### Upstream Schema Shape Heuristics

- Use Portal or CLI sections to identify [related settings][schema-grouping], not as a template for every block.
- Distinguish [fixed settings from repeatable objects][schema-fixed-settings] before mirroring an API list.

Official upstream references:

- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource-vs-inline.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md`

<!-- Contract Rule References -->

[IMPL-SCHEMA-015]: ../../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015

<!-- Cross-Document Section Anchors -->

[azure-flatten-example]: ./azure-flatten.md#azure-flatten-example
[azure-sku]: ./azure-sku.md#azure-sku
[schema-fields]: ./schema-patterns.md#schema-fields
[schema-fixed-settings]: ./schema-collections.md#schema-fixed-settings
[schema-grouping]: ./schema-blocks.md#schema-grouping

<!-- SCHEMA-SKU-EOF -->
