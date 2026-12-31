# Defaults, omission and explicit choices

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-DEFAULTS-EOF` as the final marker. Stop if either check fails.

<a name="schema-none"></a>

### The "None" Value Pattern

Under [IMPL-SCHEMA-008] in the [implementation contract](../../contracts/implementation.md), first identify what omission means for this field. In the contributor guide's `shutdown_on_idle` example, the two active modes are configurable and `None` is the API spelling of no selection. Assume a `*string` property, an empty decoded string for omission and a service that accepts `None` to reset this field. These fragments use an illustrative `azureapi` package.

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

**When `None` disables an inherited policy.** Suppose omitting `policy` inherits the parent setting, while `None` explicitly disables it. The SDK helper returns exactly the three writable choices: `Automatic`, `Manual` and `None` ([IMPL-SCHEMA-004]). Accept all three without a schema default.

```go
"policy": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    ValidateFunc: validation.StringInSlice(azureapi.PossibleValuesForPolicy(), false),
},
```

**Create and Update:** Here `Policy` is a `*string` with `omitempty`. For this service, omitting the property on Create inherits the parent setting, and omitting it on a full PUT restores inheritance. Apply this mapping on Create or when `policy` changes. On unrelated updates, keep the retrieved value.

```go
if model.Policy == "" {
    properties.Policy = nil
} else {
    properties.Policy = pointer.To(model.Policy)
}
```

**Read and import:** This API returns an absent property for inheritance and `"None"` for explicit disabling. Preserve that distinction. An API returning only the effective policy would not establish which choice was made.

```go
model.Policy = pointer.From(props.Policy)
```

**Shipped default:** If an existing `legacy_mode` argument already defaults to `None`, omission selects `None` rather than inheritance. Preserve the accepted input and default under [IMPL-SCHEMA-019]. Write the decoded value and retain a returned `None` on Read and import. Converting it to `""` would make the next plan propose the default again.

<a name="schema-none-conversion"></a>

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

For this mapping, `false` with a configured mode keeps both values. `true` with `None` keeps the block enabled. Even `false` with `None` differs from no block. In contrast, the [rules-only wrapper][azure-flatten] exposes no independent switch: its disabled state represents no active rules.

**Capability is not a default.** Suppose a tier supports a feature, omission inherits the service setting, and explicit `false` disables it. The tier determines whether the user may enable the feature, not whether the provider should send `true`.

| Case | Behavior for this example |
| --- | --- |
| Omitted on Create | Leave the property absent to inherit, even on a supported tier. |
| Explicitly disabled | Send `false`, not an omitted property. Preserve that choice on refresh. |
| Unrelated update | Preserve the existing selection. Do not recompute it from the tier. |
| Removed after configuration | Use the operation's verified reset to restore inheritance. Check the serialized request, refresh and next plan. |

If the schema instead defaults the argument to `false`, the effective Create value is already false. If the API returns only an effective boolean, that alone cannot distinguish inheritance from an explicit setting on import. Establish the mapping before promising a round trip. See [configuration presence][azure-raw-config] and [update method selection][azure-update-method].

<a name="schema-profile"></a>

### A switch that controls a collection

In this [existing schema][profile-schema], the optional parent has no default. Its child switches default to `false` only inside a present block. For a premium workspace, this enables a profile without selecting any standards:

```hcl
enhanced_security_compliance {
  automatic_cluster_update_enabled     = true
  enhanced_security_monitoring_enabled = true
  compliance_security_profile_enabled  = true
}
```

The [plan checks][profile-checks] require both prerequisites when enabled and reject selections when disabled. Trace the same [expander][profile-expand] on Create and Update and [flattener][profile-flatten] on managed and lookup Read:

| Configuration | Profile request | Refreshed selection |
| --- | --- | --- |
| No parent | No profile | No block |
| Disabled, no selection | Disabled, `[]` | Empty |
| Enabled as above | Enabled, `["NONE"]` | Empty, still enabled |
| Also set `compliance_security_profile_standards = ["HIPAA"]` | Enabled, `["HIPAA"]` | `["HIPAA"]` |

`NONE` is not a configurable standard. Neither that wire value nor the existing set type is a default for other APIs.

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

<!-- Contract Rule References -->

[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-008]: ../../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-019]: ../../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[azure-flatten]: ./azure-flatten.md#azure-flatten
[azure-raw-config]: ./azure-config.md#azure-raw-config
[azure-update-method]: ./azure-patterns.md#azure-update-method

<!-- External Sources and Examples -->

[profile-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/resource.go#L99-L121
[profile-expand]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/r_expand.go#L179-L224
[profile-flatten]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/r_flatten.go#L114-L144
[profile-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/r_schema.go#L321-L357

<!-- SCHEMA-DEFAULTS-EOF -->
