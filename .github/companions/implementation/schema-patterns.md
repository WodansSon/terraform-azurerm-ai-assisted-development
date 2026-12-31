# Schema Design Patterns

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for field types, nested blocks, preview fields and Azure schema helpers.
Normative schema requirements live in the implementation contract under [IMPL-SCHEMA-*][impl-schema-rules].
For the file and receiver that own `Arguments()`, `Attributes()` and the state model, use the [paired typed resource layouts][impl-typed-resource]. The schema rules below apply in both layouts.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.

## Schema Type Patterns

<a name="schema-fields"></a>

### Basic Field Types

Suppose the service already has a `validate.ServiceName` helper matching its naming rules. The same service accepts every whole second from 1 through 3600 in the [timeout example][schema-consistency]. Neither constraint is a provider default.

```go
// Required string field with validation
"name": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ForceNew:     true,
    ValidateFunc: validate.ServiceName,
},

// Optional boolean with default
"enabled": {
    Type:     pluginsdk.TypeBool,
    Optional: true,
    Default:  true,
},

// Optional integer with range validation
"timeout_in_seconds": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    ValidateFunc: validation.IntBetween(1, 3600),
},

// Computed string (read-only)
"endpoint": {
    Type:     pluginsdk.TypeString,
    Computed: true,
},
```

### List and Map Patterns

For the exception to the list default, see [choosing a list or set][schema-collections].

```go
// Simple string list
"allowed_origins": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Schema{
        Type: pluginsdk.TypeString,
    },
},

// List with per-element validation
"enabled_features": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringInSlice([]string{
            "FeatureA",
            "FeatureB",
            "FeatureC",
        }, false),
    },
},

// Map of string to string
"settings": {
    Type:     pluginsdk.TypeMap,
    Optional: true,
    Elem: &pluginsdk.Schema{
        Type: pluginsdk.TypeString,
    },
},
```

### Complex Nested Block Patterns

Here `setting1` accepts any non-empty free text.

```go
// Single nested block (MaxItems: 1)
"configuration": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "setting1": {
                Type:         pluginsdk.TypeString,
                Required:     true,
                ValidateFunc: validation.StringIsNotEmpty,
            },
            "setting2": {
                Type:     pluginsdk.TypeString,
                Optional: true,
                Default:  "default_value",
            },
        },
    },
},

// Multiple nested blocks
"network_configuration": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "subnet_id": {
                Type:         pluginsdk.TypeString,
                Required:     true,
                ValidateFunc: commonids.ValidateSubnetID,
            },
            "private_ip_address": {
                Type:         pluginsdk.TypeString,
                Optional:     true,
                ValidateFunc: validation.IsIPv4Address,
            },
        },
    },
},
```

## Azure-Specific Schema Patterns

<a name="schema-preview"></a>

### Preview field eligibility

Suppose the [API version check][api-versions] passes for a stable client or an approved preview client. Both models contain `mode`. Apply [IMPL-SCHEMA-007] to the proposed Terraform change:

| Evidence for `mode` | Schema decision |
| --- | --- |
| The service confirms GA for this operation. | Add the requested field subject to the usual schema checks. |
| The field is in preview. Only the API version was approved. | Defer the field, even as a computed-only attribute. |
| Explicit approval covers the lookup output only. | Add the computed lookup attribute, not a configurable resource argument. |
| Only the SDK member is known. | Identify the missing status or approval and defer the addition. |
| The output already ships and the change affects another field. | Leave the output alone. |

### Common Azure Schema Helpers

```go
// Use common Azure schema helpers
"resource_group_name": commonschema.ResourceGroupName(),
"location": commonschema.Location(),
"tags": commonschema.Tags(),

// For data sources
"resource_group_name": commonschema.ResourceGroupNameForDataSource(),
"location": commonschema.LocationComputed(),
"tags": commonschema.TagsDataSource(),
```

## Related Implementation Guidance (On-Demand)

### **Core Implementation**
- **Implementation Guide**: [implementation-guide.md](./implementation-guide.md) - Resource layout and schema ownership
- **Azure Patterns**: [azure-patterns.md](./azure-patterns.md) - Azure-specific schema behaviors and the "None" pattern

### **Testing & Validation**
- **Testing Guidelines**: [testing-unit.md](../testing/testing-unit.md) - Schema validation testing patterns
- **Error Patterns**: [error-patterns.md](./error-patterns.md) - Schema validation error handling

### **Documentation & Standards**
- **Documentation**: [Field and validation rules](../../contracts/documentation.md) with links to worked examples
- **Provider Guidelines**: [provider-guidelines.md](./provider-guidelines.md) - Azure provider schema standards

<!-- Contract Rule References -->

[IMPL-SCHEMA-007]: ../../rules/implementation/IMPL-SCHEMA-007.md#impl-schema-007

<!-- Cross-Document Section Anchors -->

[api-versions]: ./api-evolution-patterns.md#api-versions
[impl-schema-rules]: ../../contracts/implementation.md#impl-schema-rules
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[schema-collections]: ./schema-collections.md#schema-collections
[schema-consistency]: ./schema-naming.md#schema-consistency

<!-- SCHEMA-PATTERNS-EOF -->
