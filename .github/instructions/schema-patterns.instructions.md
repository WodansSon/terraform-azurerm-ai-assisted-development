---
applyTo: "internal/**/*.go"
description: Schema design patterns and validation standards for the Terraform AzureRM provider including field types, validation patterns, and Azure-specific schema considerations.
---

# Schema Design Patterns

This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `SCHEMA-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for schema design patterns, validation heuristics, and Azure-specific schema considerations.
Normative schema requirements live in the implementation contract under `IMPL-SCHEMA-*`.
For the file and receiver that own `Arguments()`, `Attributes()` and the state model, use the [paired typed resource layouts](./implementation-guide.instructions.md#typed-resource-structure-pattern). The schema rules below apply in both layouts.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.

## Schema Type Patterns

### Basic Field Types

```go
// Required string field with validation
"name": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ForceNew:     true,
    ValidateFunc: validation.StringIsNotEmpty,
},

// Optional boolean with default
"enabled": {
    Type:     pluginsdk.TypeBool,
    Optional: true,
    Default:  true,
},

// Optional integer with range validation
"timeout_seconds": {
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

### List and Set Patterns

```go
// Simple string list
"allowed_origins": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Schema{
        Type: pluginsdk.TypeString,
    },
},

// Set of strings with validation
"enabled_features": {
    Type:     pluginsdk.TypeSet,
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
    Type:     pluginsdk.TypeSet,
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

## Validation Patterns

### Schema Definition Verification Before Field Validation

`Required` means the configuration must supply an argument, not that its value is known during planning. `Optional` permits omission. With `Optional` and `Computed`, a planned value may come from the provider rather than the configuration. Choose the input to the check based on which of those facts matters. See `IMPL-SCHEMA-013` in the [implementation contract](./implementation-compliance-contract.instructions.md) and the [worked cross-field example](./implementation-guide.instructions.md#customizediff-validation-patterns).

### String Validation

The patterns, lengths and enum values below illustrate individual fields, not Azure-wide limits. Under `IMPL-SCHEMA-001` through `IMPL-SCHEMA-005`, verify what the target accepts before choosing a validator. For example, a name pattern for one resource does not establish the alphabet, length or reserved names for another.

```go
// Basic string validation
"name": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.All(
        validation.StringIsNotEmpty,
        validation.StringMatch(regexp.MustCompile(`^[a-zA-Z0-9-]+$`), "name can only contain alphanumeric characters and hyphens"),
        validation.StringLenBetween(1, 64),
    ),
},

// Enum validation using Azure SDK
"match_variable": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice(
        profiles.PossibleValuesForScrubbingRuleEntryMatchVariable(),
        false,
    ),
},

// Manual enum validation when the SDK has no matching helper
"sku_name": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice([]string{
        "Standard_S1",
        "Standard_S2",
        "Premium_P1",
    }, false),
},
```

### Integer Validation

```go
// Range validation
"port": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    Default:      80,
    ValidateFunc: validation.IntBetween(1, 65535),
},

// List of valid values
"replica_count": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    Default:      1,
    ValidateFunc: validation.IntInSlice([]int{1, 2, 3, 5, 10}),
},
```

### Fallback Validators Should Stay Exceptional

- Treat `validation.StringIsNotEmpty` as the floor, not the goal. Use it only when no stronger evidence-backed pattern, enum, length rule, resource ID validator, or format validator can be established.
- Treat `validation.IntAtLeast(...)` the same way for numeric fields. If the API or existing provider behavior defines a bounded range or explicit set of valid values, encode that real constraint instead of a one-sided minimum check.
- For `name`-like fields, prefer concrete length and character-set validation. For resource references, prefer `commonids` or resource-specific SDK validators. For URLs, IPs, durations, percentages, and sizes, prefer the corresponding format-specific validators.
- If all available evidence only proves non-empty or minimum-only semantics, document that as the fallback rationale rather than implying the generic validator is ideal.

### SDK Enum Helpers Should Be Preferred When They Match Reality

- Apply `IMPL-SCHEMA-004` to the Terraform choices. For example, if `PossibleValuesFor...` includes the redundant default in the [omission example](#the-none-value-pattern), use the two configurable SDK constants instead. If omission inherits a policy but `None` explicitly disables it, keep that choice. The name alone does not decide.
- Do not pull enum values from unrelated services or discriminator branches into a field's validator just because they happen to exist in the same SDK namespace.

### Validation Placement

Apply `IMPL-EVID-002` and `IMPL-SCHEMA-005` in the [implementation contract](./implementation-compliance-contract.instructions.md). Check the generated SDK, `commonids`, `internal/tf/validation` and the service's `validate` package. Compare accepted and rejected inputs, not just function names. If the target's requirements are unclear, identify the missing evidence rather than tightening validation.

Use a matching helper directly. If none fits, a readable combination of helpers or a short local check such as parsing one date can stay inline. The reason to extract a validator is the custom logic it owns, not the number of lines or the placement of unrelated legacy code.

### Custom Validation Functions

**Inline composition.** Suppose a path must be nonempty and only the root path may start with `/`. The following accepts `/` and `reports`, but not `/reports` or `""`. A named wrapper would add no behavior.

```go
"{{FIELD_NAME}}": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.All(
        validation.StringIsNotEmpty,
        validation.Any(
            validation.StringDoesNotStartWithOneOf("/"),
            validation.StringInSlice([]string{"/"}, false),
        ),
    ),
},
```

**Service-local validation.** Suppose a string must contain two unsigned 64-bit decimal integers separated by `-`, with the first strictly smaller than the second. This is an illustrative input format, not a general rule for ranges. If the target allows equal endpoints or a single value, this validator does not fit.

When no existing validator covers that format and ordering, put the parsing and comparison in `validate/ordered_range.go` rather than a long anonymous `ValidateFunc` in the schema:

```go
func OrderedRange(v any, k string) ([]string, []error) {
    value, ok := v.(string)
    if !ok {
        return nil, []error{fmt.Errorf("expected `%s` to be a string", k)}
    }

    left, right, found := strings.Cut(value, "-")
    if !found {
        return nil, []error{fmt.Errorf("expected `%s` in the form `start-end`", k)}
    }

    start, err := strconv.ParseUint(left, 10, 64)
    if err != nil {
        return nil, []error{fmt.Errorf("invalid start of `%s`: %+v", k, err)}
    }

    end, err := strconv.ParseUint(right, 10, 64)
    if err != nil {
        return nil, []error{fmt.Errorf("invalid end of `%s`: %+v", k, err)}
    }

    if start >= end {
        return nil, []error{fmt.Errorf("the start of `%s` must be less than the end", k)}
    }

    return nil, nil
}
```

The schema references the validator directly:

```go
"{{FIELD_NAME}}": {
    Type:         pluginsdk.TypeString,
    Required:     true,
    ValidateFunc: validate.OrderedRange,
},
```

Under `TEST-WF-006` and `TEST-PATTERN-005` in the [testing contract](./testing-compliance-contract.instructions.md), explain in `validate/ordered_range_test.go` why checking the format alone misses invalid ordering. Accept `9-10` and reject `10-9`, `9-9` and malformed input. These cases exercise the provider's decision, not SDK error text.

## Azure-Specific Schema Patterns

### Common Azure Schema Helpers

For the authoritative preview-field requirement, see `IMPL-SCHEMA-007` in `.github/instructions/implementation-compliance-contract.instructions.md`.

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

### The "None" Value Pattern

Under `IMPL-SCHEMA-008` in the [implementation contract](./implementation-compliance-contract.instructions.md), first identify what omission means for this field. In the contributor guide's `shutdown_on_idle` example, the two active modes are configurable and `None` is the API spelling of no selection. Assume a `*string` property, an empty decoded string for omission and a service that accepts `None` to reset this field. These fragments use an illustrative `azureapi` package.

```go
"shutdown_on_idle": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    ValidateFunc: validation.StringInSlice([]string{
        string(azureapi.ShutdownOnIdleModeUserAbsence),
        string(azureapi.ShutdownOnIdleModeLowUsage),
    }, false),
},
```

**Create or a change to this field:** Assign the value on the writable model. On an unrelated update leave the retrieved field alone.

```go
shutdownOnIdle := model.ShutdownOnIdle
if shutdownOnIdle == "" {
    shutdownOnIdle = string(azureapi.ShutdownOnIdleModeNone)
}
properties.ShutdownOnIdle = pointer.To(shutdownOnIdle)
```

**Read and import:** Only the configurable argument uses this conversion. For a computed-only string, `pointer.From(props.ShutdownOnIdle)` would retain the returned `None`. The empty Go string below is the model's representation of no selection, not a test for Terraform null during planning.

```go
model.ShutdownOnIdle = pointer.From(props.ShutdownOnIdle)
if model.ShutdownOnIdle == string(azureapi.ShutdownOnIdleModeNone) {
    model.ShutdownOnIdle = ""
}
```

### Enhanced "None" Value Conversion Pattern

**Normalize the field, not its siblings.** Suppose a singleton block has a required `enabled` boolean and an optional `mode`. A missing object means no block. A disabled object can retain its mode, and `None` means only that no mode was selected. Here the illustrative API returns a boolean and a pointer to a string enum.

```go
func flattenFeature(input *azureapi.Feature) []FeatureModel {
    if input == nil {
        return []FeatureModel{}
    }

    mode := pointer.FromEnum(input.Mode)
    if mode == string(azureapi.FeatureModeNone) {
        mode = ""
    }

    return []FeatureModel{{Enabled: input.Enabled, Mode: mode}}
}
```

For this mapping, `false` with a configured mode keeps both values. `true` with `None` keeps the block enabled. Even `false` with `None` differs from no block. In contrast, the [rules-only wrapper](./azure-patterns.instructions.md#implementation-pattern-for-schema-flattening) exposes no independent switch: its disabled state represents no active rules.

**Capability is not a default.** Suppose a tier supports a feature, omission inherits the service setting, and explicit `false` disables it. The tier determines whether the user may enable the feature, not whether the provider should send `true`.

| Case | Behavior for this example |
| --- | --- |
| Omitted on Create | Leave the property absent to inherit, even on a supported tier. |
| Explicitly disabled | Send `false`, not an omitted property. Preserve that choice on refresh. |
| Unrelated update | Preserve the existing selection. Do not recompute it from the tier. |
| Removed after configuration | Use the operation's verified reset to restore inheritance. Check the serialized request, refresh and next plan. |

If the schema instead defaults the argument to `false`, the effective Create value is already false. If the API returns only an effective boolean, that alone cannot distinguish inheritance from an explicit setting on import. Establish the mapping before promising a round trip. See [configuration presence](./azure-patterns.instructions.md#when-to-use-dgetrawconfig-vs-dget) and [update method selection](./azure-patterns.instructions.md#choosing-the-update-method).

### Advanced "Enabled" Property Handling Patterns

### Avoid "Enabled/Disabled" string enums (schema standards)

High-signal smell:
- A `TypeString` schema field (or equivalent) whose only meaningful allowed values are `Enabled`/`Disabled`, `Enable`/`Disable`, or `On`/`Off` is a strong hint the provider schema is modeling a boolean as an enum.

Preferred pattern:
- Model these as a boolean `*_enabled` instead of a string enum.

Scope note:
- This is primarily a **new schema surface area** standard; for already-shipped fields, prefer deprecation/migration patterns over breaking renames.

Tri-state nuance (for example `Enabled`/`Disabled`/`None` or `On`/`Off`/`None`):
- Do not accept a string enum by default.
- First determine whether `None` is semantically equivalent to omitted/default behavior.
    - If `None` == omitted/default: prefer an *optional* `*_enabled` boolean and map:
        - Terraform null/omitted -> Azure `None` (or omit the property)
        - `true` -> Azure `Enabled`
        - `false` -> Azure `Disabled`
    - If `None` is a distinct, user-settable state (not representable as omission): a string enum may be justified, but the implementation must explicitly justify why a boolean cannot model the API semantics.

### Optional blocks and capability checks

Apply `IMPL-SCHEMA-010` in the [implementation contract](./implementation-compliance-contract.instructions.md) at each level. In these illustrative singleton lists, the switches are independent and omitted switches default to `false`. The block itself is optional. Supplying `false` counts as a selection; relying on both defaults inside an empty block does not.

```go
"advanced_security": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "assessment_enabled": {
                Type:         pluginsdk.TypeBool,
                Optional:     true,
                Default:      false,
                AtLeastOneOf: []string{"advanced_security.0.assessment_enabled", "advanced_security.0.detection_enabled"},
            },
            "detection_enabled": {
                Type:         pluginsdk.TypeBool,
                Optional:     true,
                Default:      false,
                AtLeastOneOf: []string{"advanced_security.0.assessment_enabled", "advanced_security.0.detection_enabled"},
            },
        },
    },
},
```

**Capability checks:** Suppose only detection requires tier support. Under `IMPL-SCHEMA-001`, check the planned tier and `detection_enabled` together. Reject `true` on a known unsupported tier, including a tier downgrade while detection stays on. Do not disable assessment or reject `false` merely because enabling detection is unsupported. If the operation prohibits sending the property at all, check that different constraint instead. Use the target operation's evidence, not a list of tier names copied from another resource.

For an unresolved tier or switch, follow the [plan-time checks](./azure-patterns.instructions.md#unknown-ctyvalue-traversal-pattern). Defer only the dependent decision and recheck it before writing. An expander that silently returns an all-disabled object hides the requested change.

**Nested singletons:** Here `monitoring.enabled` is required when `monitoring` is present. The optional `logs` and `metrics` blocks each need their own group. Each `.0` crosses a `TypeList` with `MaxItems: 1`. These paths do not work through sets or repeated blocks.

```go
"monitoring": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "enabled": {
                Type:     pluginsdk.TypeBool,
                Required: true,
            },
            "logs": {
                Type:     pluginsdk.TypeList,
                Optional: true,
                MaxItems: 1,
                Elem: &pluginsdk.Resource{
                    Schema: map[string]*pluginsdk.Schema{
                        "read_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.logs.0.read_enabled", "monitoring.0.logs.0.write_enabled"},
                        },
                        "write_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.logs.0.read_enabled", "monitoring.0.logs.0.write_enabled"},
                        },
                    },
                },
            },
            "metrics": {
                Type:     pluginsdk.TypeList,
                Optional: true,
                MaxItems: 1,
                Elem: &pluginsdk.Resource{
                    Schema: map[string]*pluginsdk.Schema{
                        "latency_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.metrics.0.latency_enabled", "monitoring.0.metrics.0.request_count_enabled"},
                        },
                        "request_count_enabled": {
                            Type:         pluginsdk.TypeBool,
                            Optional:     true,
                            Default:      false,
                            AtLeastOneOf: []string{"monitoring.0.metrics.0.latency_enabled", "monitoring.0.metrics.0.request_count_enabled"},
                        },
                    },
                },
            },
        },
    },
},
```

`monitoring { enabled = false }` is not empty. Adding `logs {}` makes it invalid even if `metrics` is configured. `ExactlyOneOf` would incorrectly prohibit two switches in the same child.

**Request and state:** The schema does not establish the service's parent-child behavior. Compare these cases against the [default mapping example](#enhanced-none-value-conversion-pattern) and the actual writable API model:

| Transition | Evidence to check |
| --- | --- |
| Omit `monitoring` on Create | Does the operation accept absence, require an explicit disabled object, or inherit a setting? |
| Disable the parent with configured children | If the API retains their settings, preserve those selections through expansion and Read. If it forbids them, validate the combination instead of dropping them. |
| Remove only `logs` | Apply the verified reset to `logs` without resetting `metrics`. Preserve unrelated settings on the retrieved object. |
| Remove the parent | Verify how the request clears prior settings and how Read represents the result. Compare the serialized request, refreshed state, and next plan under `IMPL-PATCH-001/002`. |

### SixPointOh Feature Flag Patterns

**Breaking Changes and Deprecation Management:**

The `SixPointOh` feature flag system allows controlled introduction of breaking changes during development of major provider versions. This system is essential for managing deprecations and breaking changes in a controlled way.

**Key Functions:**
```go
import "github.com/hashicorp/terraform-provider-azurerm/internal/features"

// Check if running in 6.0 mode
if features.SixPointOh() {
    // Breaking change behavior for 6.0
}
```

**Untyped Resource Schema Deprecation Pattern:**
```go
// Schema with conditional deprecated fields (untyped resources)
func resourceServiceSchema() map[string]*pluginsdk.Schema {
    schema := map[string]*pluginsdk.Schema{
        "name": {
            Type:     pluginsdk.TypeString,
            Required: true,
            ForceNew: true,
        },
        "new_field": {
            Type:     pluginsdk.TypeString,
            Optional: true,
        },
    }

    // Add deprecated fields conditionally - placed after main schema
    if !features.SixPointOh() {
        schema["legacy_field"] = &pluginsdk.Schema{
            Type:       pluginsdk.TypeString,
            Optional:   true,
            Deprecated: "This field will be removed in v6.0. Use `new_field` instead.",
        }
    }

    return schema
}
```

**Typed Resource Schema Deprecation Pattern:**
```go
// Schema with conditional deprecated fields (typed resources)
func (r ServiceNameResource) Arguments() map[string]*pluginsdk.Schema {
    arguments := map[string]*pluginsdk.Schema{
        "name": {
            Type:     pluginsdk.TypeString,
            Required: true,
            ForceNew: true,
        },
        "new_field": {
            Type:     pluginsdk.TypeString,
            Optional: true,
        },
    }

    // Add deprecated fields conditionally - placed after main schema
    if !features.SixPointOh() {
        arguments["legacy_field"] = &pluginsdk.Schema{
            Type:       pluginsdk.TypeString,
            Optional:   true,
            Deprecated: "This field will be removed in v6.0. Use `new_field` instead.",
        }
    }

    return arguments
}
```

**Untyped Resource Implementation Patterns:**
```go
// Conditional behavior in resource operations (untyped)
func resourceServiceNameCreate(ctx context.Context, d *pluginsdk.ResourceData, meta interface{}) error {
    properties := &serviceapi.Properties{
        Name: d.Get("name").(string),
    }

    // Use new field in 6.0, legacy field in 5.x
    if features.SixPointOh() {
        if newField := d.Get("new_field").(string); newField != "" {
            properties.NewProperty = pointer.To(newField)
        }
    } else {
        if legacyField := d.Get("legacy_field").(string); legacyField != "" {
            properties.LegacyProperty = pointer.To(legacyField)
        }
    }

    return nil
}

// Conditional state management (untyped)
func resourceServiceNameRead(ctx context.Context, d *pluginsdk.ResourceData, meta interface{}) error {
    resp, err := client.Get(ctx, id)
    if err != nil {
        return err
    }

    d.Set("name", resp.Properties.Name)
    d.Set("new_field", pointer.From(resp.Properties.NewProperty))

    // Only set legacy field in 5.x mode
    if !features.SixPointOh() {
        d.Set("legacy_field", pointer.From(resp.Properties.LegacyProperty))
    }

    return nil
}
```

**Typed Resource Implementation Patterns:**
```go
// Typed resource model with conditional fields
type ServiceNameResourceModel struct {
    Name      string `tfschema:"name"`
    NewField  string `tfschema:"new_field"`

    // Legacy field handled conditionally in decode/encode
    LegacyField string `tfschema:"legacy_field,removedInNextMajorVersion"`
}

// Conditional behavior in typed resource operations
func (r ServiceNameResource) Create() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            var model ServiceNameResourceModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }

            properties := &serviceapi.Properties{
                Name: model.Name,
            }

            // Use new field in 6.0, legacy field in 5.x
            if features.SixPointOh() {
                if model.NewField != "" {
                    properties.NewProperty = pointer.To(model.NewField)
                }
            } else {
                if model.LegacyField != "" {
                    properties.LegacyProperty = pointer.To(model.LegacyField)
                }
            }

            return nil
        },
    }
}
```

**Testing with SixPointOh:**
```go
// Test both 4.x and 5.0 behaviors
func TestAccResource_deprecationBehavior(t *testing.T) {
    // Skip test when using deprecated functionality in 6.0 mode
    if features.SixPointOh() {
        t.Skip("Test skipped in 6.0 mode: `legacy_field` was deprecated and removed in v6.0")
    }

    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    // Test current behavior (5.x mode)
    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.withLegacyField(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("legacy_field").HasValue("test"),
            ),
        },
        data.ImportStep(),
    })
}

// Test configuration using legacy patterns
func (r ResourceResource) withLegacyField(data acceptance.TestData) string {
    return fmt.Sprintf(`
resource "azurerm_resource" "test" {
  name                = "acctest-%d"
  resource_group_name = azurerm_resource_group.test.name
  location            = azurerm_resource_group.test.location

    # Legacy field - will show deprecation warning in 5.x mode
  legacy_field = "test"
}
`, data.RandomInteger)
}
```

**Important Considerations:**
- **Schema override shape**: Define the desired 6.0 schema first, then restore the current 5.x definition inside one `if !features.SixPointOh()` block; do not use inline anonymous functions to switch defaults, validation, or other schema behavior
- **Compatibility tests**: Update normal test configurations to the 6.0 surface and keep one compatibility configuration that uses the legacy property outside 6.0 mode
- **Environment Variable**: The `ARM_SIXPOINTZERO_BETA` environment variable enables 6.0 mode for testing
- **Development Only**: This flag is for development and testing - NOT for production use
- **State Changes**: Enabling 6.0 mode may cause irreversible state changes
- **Documentation**: Always document the migration path in breaking change guides

These examples illustrate `IMPL-SCHEMA-019` (next-major behavior) and `TEST-PATTERN-014` (compatibility coverage). For the upstream procedure, see `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md`.

### Advanced Schema Validation Patterns

For the authoritative requirements on list cardinality, non-empty optional `TypeList` blocks, single-property wrapper flattening, and portal-required fields, see `IMPL-SCHEMA-009` through `IMPL-SCHEMA-012` in `.github/instructions/implementation-compliance-contract.instructions.md`.

For a verified cross-field constraint inside a block, see the [nested raw-value example](./azure-patterns.instructions.md#unknown-ctyvalue-traversal-pattern). The schema gives the block its type, but cannot tell you that its elements or their values are known during planning.

## Complex Schema Patterns

### Advanced Schema Patterns

```go
// Single configuration block
"configuration": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: configurationSchema(),
    },
},

// Limited multiple items with Azure service constraints
"log_scrubbing_rule": {
    Type:     pluginsdk.TypeSet,
    Optional: true,
    MaxItems: 3, // Azure service limitation
    Elem: &pluginsdk.Resource{
        Schema: scrubbingRuleSchema(),
    },
},

// Unlimited items (don't specify MaxItems)
"network_interface": {
    Type:     pluginsdk.TypeSet,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: networkInterfaceSchema(),
    },
},
```

### TypeSet vs TypeList Guidelines

**Use TypeSet when:**
- Order doesn't matter
- Duplicates should be prevented
- Items are independent configurations

```go
"log_scrubbing_rule": {
    Type:     pluginsdk.TypeSet,
    MaxItems: 3,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "match_variable": {
                Type:     pluginsdk.TypeString,
                Required: true,
                ValidateFunc: validation.StringInSlice(
                    profiles.PossibleValuesForScrubbingRuleEntryMatchVariable(),
                    false),
            },
        },
    },
},
```

**Use TypeList when:**
- Order matters
- Duplicates are allowed/meaningful
- Sequential processing is required

```go
"custom_rule": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: customRuleSchema(),
    },
},
```

### Sensitive Field Patterns

```go
// Sensitive strings (passwords, keys, secrets)
"password": {
    Type:      pluginsdk.TypeString,
    Required:  true,
    Sensitive: true,
},

// Sensitive in state but not in logs
"connection_string": {
    Type:      pluginsdk.TypeString,
    Computed:  true,
    Sensitive: true,
},
```

### Inline Versus Separate Resource Decision

- Inline simple properties when the new functionality is just configuration on the parent resource.
- Inline child blocks when the functionality has a strict `1:1` relationship with the parent, no independent lifecycle, no unique resource ID, no separate API endpoint, and no extra security or team boundary implications.
- Prefer a separate resource when the functionality has its own lifecycle or unique ID, its own create or update or delete endpoint, crosses control-plane or data-plane boundaries, requires broader permissions, or naturally belongs to another team boundary.
- Support both inline and separate forms only with caution. Inline logic must not overwrite externally managed settings when those settings are absent from configuration.

### Resource Identity and Write-Only Attribute Patterns

- For new managed resources, see `IMPL-WF-002` in the [implementation contract](./implementation-compliance-contract.instructions.md).
- If current resource-identity generator limitations or unsupported identity types mean Resource Identity genuinely cannot be implemented, explain that in the PR instead of silently omitting it.
- Typed resources that support resource identity should implement `sdk.ResourceWithIdentity`, set identity data immediately after `metadata.SetID(id)` in create, and set it again during read before encoding state.
- Untyped resources should pair `pluginsdk.GenerateIdentitySchema(...)` with `pluginsdk.ImporterValidatingIdentity(...)` and `pluginsdk.SetResourceIdentityData(...)` in create and read.
- Resource identity tests are generator-driven. Add the `go:generate` resource-identity test comment near the imports and map every ID segment through either `-properties` or `-compare-values`; if the resource ID omits `subscription_id`, use `-no-subscription-id`.
- Resource identity generation currently does not support composite resource IDs or custom IDs outside `commonids` and `go-azure-sdk`, and numeric ID segment names can produce incorrect snake_case field names.
- Write-only attributes are appropriate only for sensitive scalar resource attributes that are not `ForceNew`, not `Computed`, and not nested in unsupported collection shapes.
- Set `ConflictsWith` symmetrically between the original sensitive field and its write-only counterpart.
- Set `RequiredWith` symmetrically between the write-only field and its `<name>_wo_version` trigger, and validate the trigger with `validation.IntAtLeast(1)` so Plugin SDK v2's persisted zero value cannot be configured as a version.
- Use `pluginsdk.GetWriteOnly(...)` in create and when the trigger changes during update, and persist the trigger field in state during read to avoid permanent diffs.
- Gate write-only tests on Terraform `1.11+` and prefer the shared `acceptance.WriteOnlyKeyVaultSecretTemplate` test helper for secret-backed values.

```go
"password": {
    Type:          pluginsdk.TypeString,
    Optional:      true,
    Sensitive:     true,
    ConflictsWith: []string{"password_wo"},
},

"password_wo": {
    Type:          pluginsdk.TypeString,
    Optional:      true,
    WriteOnly:     true,
    RequiredWith:  []string{"password_wo_version"},
    ConflictsWith: []string{"password"},
},

"password_wo_version": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    RequiredWith: []string{"password_wo"},
    ValidateFunc: validation.IntAtLeast(1),
},
```
## Field Naming Standards

### Descriptive Field Names

```go
// PREFERRED - Descriptive and clear
"log_scrubbing_rule": {
    Type:     pluginsdk.TypeSet,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "match_variable": {
                Type:     pluginsdk.TypeString,
                Required: true,
            },
        },
    },
},

// AVOID - Generic or ambiguous names
"scrubbing_rule": {  // Too generic - what kind of scrubbing?
    Type:     pluginsdk.TypeSet,
    Optional: true,
},
"rule": {  // Too vague - what kind of rule?
    Type:     pluginsdk.TypeSet,
    Optional: true,
},
```

### Consistency Across Resources

```go
// Consistent naming for similar functionality
"response_timeout_seconds": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    ValidateFunc: validation.IntBetween(16, 240),
},

// Use same pattern across resources
"connection_timeout_seconds": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    ValidateFunc: validation.IntBetween(1, 300),
},
```

### Field Ordering Standards

Use `IMPL-SCHEMA-002` in the [implementation contract](./implementation-compliance-contract.instructions.md). In this typed resource, the ID ends with `name` and is scoped to `resource_group_name`. `tags` is the last entry in `Arguments()`.

```go
func (r ServiceResource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validation.StringIsNotEmpty,
        },
        "resource_group_name": commonschema.ResourceGroupName(),
        "location":            commonschema.Location(),

        "enabled": {
            Type:     pluginsdk.TypeBool,
            Optional: true,
            Default:  true,
        },
        "timeout_seconds": {
            Type:         pluginsdk.TypeInt,
            Optional:     true,
            ValidateFunc: validation.IntBetween(1, 3600),
        },
        "tags": commonschema.Tags(),
    }
}

func (r ServiceResource) Attributes() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "endpoint": {Type: pluginsdk.TypeString, Computed: true},
        "status":   {Type: pluginsdk.TypeString, Computed: true},
    }
}
```

### Upstream Property Naming Rules

- Prefer Azure Portal or other marketed Azure terminology over raw REST property names when that gives practitioners a more recognizable user-facing term.
- Prefer the marketed Azure name over raw API names when they differ.
- Use full words instead of abbreviations unless a schema or service constraint forces a shorter value.
- Use singular names for blocks that represent one configured object at a time, even when the implementation uses `TypeList` or a similar container.
- Use plural names for lists of primitive values and for computed-only collections that return multiple values.
- Suffix resource references as `{resource_name}_id` using the full resource name without the `azurerm_` prefix.
- Use `_enabled` for booleans by default, but prefer more accurate stateful names such as `mtls_required` or `terms_of_service_accepted` when `_enabled` would be awkward or misleading.
- Flip negative API booleans into affirmative provider names and avoid `is_` or `no_` prefixes in public schema.
- Add explicit format or unit suffixes when the value requires one, such as `_base64`, `_in_seconds`, `_in_utc`, `_in_gb`, or `_percentage`.

### Upstream Schema Shape Heuristics

- Group semantically related arguments into a block or equivalent grouped shape when the Azure Portal or CLI presents them as one conceptual settings area and a flat schema would scatter that configuration.
- Avoid ambiguous collection-shaped schemas where multiple list entries can target the same conceptual slot and leave Terraform users guessing which value wins.
- When the Azure API exposes a repeated collection shape but the user intent is really one object with distinct semantic fields, reshape the Terraform schema to make those distinct semantics explicit.

Official upstream references:

- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource-vs-inline.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md`
- `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-naming.md`

## Testing Schema Patterns

### Advanced Configuration Testing

```go
func TestAccResource_advancedConfiguration(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.advancedConfigurationComplete(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("monitoring.0.enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.metrics.0.enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.logs.0.enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.advancedConfigurationDisabled(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("monitoring.0.enabled").HasValue("false"),
            ),
        },
        data.ImportStep(),
    })
}
```

### Field Removal ForceNew Testing

```go
func TestAccResource_advancedConfiguration_fieldRemovalForceNew(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.withIrreversibleFeature(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("irreversible_feature_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config:             r.withoutIrreversibleFeature(data),
            ExpectNonEmptyPlan: true,
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("irreversible_feature_enabled").HasValue("false"),
            ),
        },
        data.ImportStep(),
    })
}
```

### Optional+Computed Field Testing

```go
func TestAccResource_optionalComputedDefaultRestoration(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.withExplicitOCValues(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("cookie_expiration_in_minutes").HasValue("60"),
                check.That(data.ResourceName).Key("resilient_vm_creation_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withoutOCFields(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("cookie_expiration_in_minutes").HasValue("30"),
                check.That(data.ResourceName).Key("resilient_vm_creation_enabled").HasValue("false"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withExplicitOCValues(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("cookie_expiration_in_minutes").HasValue("60"),
                check.That(data.ResourceName).Key("resilient_vm_creation_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
    })
}
```

## Test Configuration Helpers

### Advanced Pattern Helpers

```go
func (r ResourceResource) withExplicitOCValues(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "test" {
  name     = "acctestRG-%d"
  location = "%s"
}

resource "azurerm_resource" "test" {
  name                             = "acctest-%d"
  resource_group_name              = azurerm_resource_group.test.name
  location                         = azurerm_resource_group.test.location
  sku_name                        = "Premium"

  # Explicit O+C values
  cookie_expiration_in_minutes    = 60
  resilient_vm_creation_enabled   = true

  encryption_settings {
    enabled          = true
    key_vault_key_id = azurerm_key_vault_key.test.id
  }
}
`, data.RandomInteger, data.Locations.Primary, data.RandomInteger)
}

func (r ResourceResource) withoutOCFields(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "test" {
  name     = "acctestRG-%d"
  location = "%s"
}

resource "azurerm_resource" "test" {
  name                = "acctest-%d"
  resource_group_name = azurerm_resource_group.test.name
  location            = azurerm_resource_group.test.location
  sku_name           = "Premium"

  # O+C fields removed - should show Azure service defaults in state
}
`, data.RandomInteger, data.Locations.Primary, data.RandomInteger)
}

func (r ResourceResource) withIrreversibleFeature(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "test" {
  name     = "acctestRG-%d"
  location = "%s"
}

resource "azurerm_resource" "test" {
  name                           = "acctest-%d"
  resource_group_name            = azurerm_resource_group.test.name
  location                       = azurerm_resource_group.test.location
  sku_name                      = "Premium"

  # Irreversible feature that cannot be disabled once enabled
  irreversible_feature_enabled  = true
}
`, data.RandomInteger, data.Locations.Primary, data.RandomInteger)
}

func (r ResourceResource) withoutIrreversibleFeature(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "test" {
  name     = "acctestRG-%d"
  location = "%s"
}

resource "azurerm_resource" "test" {
  name                = "acctest-%d"
  resource_group_name = azurerm_resource_group.test.name
  location            = azurerm_resource_group.test.location
  sku_name           = "Premium"

  # irreversible_feature_enabled field removed - should trigger ForceNew
}
`, data.RandomInteger, data.Locations.Primary, data.RandomInteger)
}
```

## Related Implementation Guidance (On-Demand)

### **Core Implementation**
- **Implementation Guide**: [implementation-guide.instructions.md](./implementation-guide.instructions.md) - Complete implementation patterns with schema integration
- **Azure Patterns**: [azure-patterns.instructions.md](./azure-patterns.instructions.md) - Azure-specific schema behaviors and the "None" pattern

### **Testing & Validation**
- **Testing Guidelines**: [testing-guidelines.instructions.md](./testing-guidelines.instructions.md) - Schema validation testing patterns
- **Error Patterns**: [error-patterns.instructions.md](./error-patterns.instructions.md) - Schema validation error handling

### **Documentation & Standards**
- **Documentation Guidelines**: [documentation-guidelines.instructions.md](./documentation-guidelines.instructions.md) - Documenting schema fields and validation
- **Provider Guidelines**: [provider-guidelines.instructions.md](./provider-guidelines.instructions.md) - Azure provider schema standards

<!-- SCHEMA-PATTERNS-EOF -->
