# Schema Design Patterns

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for schema design patterns, validation heuristics, and Azure-specific schema considerations.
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

## Validation Patterns

### Schema Definition Verification Before Field Validation

`Required` means the configuration must supply an argument, not that its value is known during planning. `Optional` permits omission. With `Optional` and `Computed`, a planned value may come from the provider rather than the configuration. Choose the input to the check based on which of those facts matters. See [IMPL-SCHEMA-013] in the [implementation contract](../../contracts/implementation.md) and the [worked cross-field example][impl-diff].

<a name="schema-portal"></a>

### Required in the Azure Portal

Under [IMPL-SCHEMA-012], suppose the portal marks two new Create inputs with `*`. Both accept 1 to 10. Requests omitting each property separately succeeded, but the results differed:

| Property absent from the request | Verified result | Terraform input |
| --- | --- | --- |
| `worker_count` | Zero workers. No jobs can run. | `Required` |
| `retry_limit` | The service consistently allows three retries and jobs run normally. | `Optional` with `Default: 3` |

```go
"worker_count": {
    Type:         pluginsdk.TypeInt,
    Required:     true,
    ValidateFunc: validation.IntBetween(1, 10),
},
"retry_limit": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    Default:      3,
    ValidateFunc: validation.IntBetween(1, 10),
},
```

Omitting `retry_limit` from HCL now supplies `3`. A request sending `3` does not test API omission. Neither does sending a pointer to `0`.

**Shipped optional inputs:** Compare two changes proposed for a minor release:

- **Compatibility break:** Existing configurations omit `retention_days` successfully. The Portal marks it required, but changing it to `Required` would reject those configurations before any request. Keep it `Optional` under [IMPL-SCHEMA-019]. Both local and committed reviews report the proposed change as a blocking Issue.
- **Unchanged behavior:** Moving `delay_seconds` into a helper preserves `Optional` and `Default: 3`. Omitting it from HCL still sends `3`. The Portal screenshot does not identify the operation or configuration, and no request shows whether the API accepts omission and the resource still works without the property. Under [IMPL-EVID-002], state those limits and preserve the input. Neither review raises a finding or requests a change.

**Conditional alternative:** Suppose only `mode = "Manual"` needs workers. `Automatic` runs normally without them. Replace the `worker_count` declaration above and call `validateWorkers` from either [CustomizeDiff callback][impl-diff]. The lookup result stays `Computed`.

```hcl
mode         = "Manual"
worker_count = 2
```

```go
"worker_count": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    ValidateFunc: validation.IntBetween(1, 10),
},
```

```go
func validateWorkers(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	mode, count := raw.GetAttr("mode"), raw.GetAttr("worker_count")
	if !mode.IsKnown() || mode.IsNull() || !count.IsKnown() {
		return nil
	}
	return checkWorkers(mode.AsString(), !count.IsNull())
}

func checkWorkers(mode string, supplied bool) error {
	if mode == "Manual" && !supplied {
		return errors.New("`worker_count` is required when `mode` is `Manual`")
	}
	return nil
}
```

Changing only `mode` to `Manual` must catch an omitted count. Under [IMPL-SCHEMA-013], unknown is not omitted. Recheck resolved inputs before either write. Here zero means absent **only** because the schema rejects explicit zero and supplies no default. This example assumes a fresh request where omission selects automatic allocation.

```go
func expandWorkerCount(mode string, count int) (*int64, error) {
	if err := checkWorkers(mode, count != 0); err != nil {
		return nil, err
	}
	if count == 0 {
		return nil, nil
	}
	return pointer.To(int64(count)), nil
}
```

<a name="schema-string-validation"></a>

### String Validation

The patterns, lengths and enum values below illustrate individual fields, not Azure-wide limits. Under [IMPL-SCHEMA-001] through [IMPL-SCHEMA-005], verify what the target accepts before choosing a validator. For example, a name pattern for one resource does not establish the alphabet, length or reserved names for another.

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

```

For an explicit enum list when no SDK helper matches, see the [single SKU argument][schema-sku].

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

Under [IMPL-SCHEMA-003], match the validator to the inputs the operation accepts:

- A description accepts any non-empty text, including spaces alone: `validation.StringIsNotEmpty`. If the service rejects whitespace-only text too, use `validation.StringIsNotWhiteSpace`.
- A count accepts every positive integer with no upper bound: `validation.IntAtLeast(1)`. That check would wrongly accept `4` for the discrete `replica_count` above.
- The SDK shows only `string` or a minimum count. Identify the missing format or upper bound. Missing constraints do not establish free text or an unbounded range.

<a name="schema-enums"></a>

### SDK Enum Helpers Should Be Preferred When They Match Reality

Under [IMPL-SCHEMA-004], suppose `serviceapi.PossibleValuesForMode()` returns `Automatic`, `Manual` and `Managed`. Compare two operations at the same API version:

```go
"source_mode": {
	Type:         pluginsdk.TypeString,
	Required:     true,
	ValidateFunc: validation.StringInSlice(serviceapi.PossibleValuesForMode(), false),
},
"target_mode": {
	Type:     pluginsdk.TypeString,
	Required: true,
	ValidateFunc: validation.StringInSlice([]string{
		string(serviceapi.ModeAutomatic),
		string(serviceapi.ModeManual),
	}, false),
},
```

The source accepts all three. The target rejects `Managed` on every write, so copying the generated helper there would admit an invalid request. Copying the subset back to the source would reject a supported choice. If the target instead accepts `Managed` on one tier, include it and check [the tier and mode together][schema-capabilities].

In the [omission example][schema-none], `None` is an API default, not another user choice. If omission inherits a policy but `None` explicitly disables it, keep that choice. Do not filter a computed-only result as though it were an argument.

<a name="schema-validation"></a>

### Validation Placement

Under [IMPL-EVID-002] and [IMPL-SCHEMA-005], check similar fields, the generated SDK, `commonids`, `internal/tf/validation` and the service's `validate` package. Compare accepted and rejected inputs, not just function names. If the target's requirements are unclear, identify the missing evidence rather than tightening validation.

**Direct reuse.** The [name example][schema-fields] uses `validate.ServiceName` directly because it already enforces the required constraints. Leave unrelated legacy validators in place.

**Inline composition.** For a string of 1 to 64 bytes with no ASCII spaces, use `validation.All(validation.StringLenBetween(1, 64), validation.StringDoesNotContainAny(" "))` instead of an anonymous function that repeats both checks.

Nested helpers also belong inline. Suppose a path must be nonempty and only the root path may start with `/`. The following accepts `/` and `reports`, but not `/reports` or `""`. A named wrapper would add no behavior.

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

**Short inline check.** Suppose `expiry` accepts only a calendar date in `YYYYMMDD` format and no helper or clear composition matches. Keep the single parse inline. It accepts `20240229` but rejects `20230229` and `2024-02-29`.

```go
"expiry": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    ValidateFunc: func(v any, k string) ([]string, []error) {
        value, ok := v.(string)
        if !ok {
            return nil, []error{fmt.Errorf("expected `%s` to be a string", k)}
        }
        if _, err := time.Parse("20060102", value); err != nil {
            return nil, []error{fmt.Errorf("expected `%s` to be a valid date in `YYYYMMDD` format: %+v", k, err)}
        }
        return nil, nil
    },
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

Under [TEST-WF-006] and [TEST-PATTERN-005] in the [testing contract](../../contracts/testing.md), explain in `validate/ordered_range_test.go` why checking the format alone misses invalid ordering. Accept `9-10` and reject `10-9`, `9-9` and malformed input. These cases exercise the provider's decision, not SDK error text.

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

<a name="schema-capabilities"></a>

### Block presence and capability checks

Apply [IMPL-SCHEMA-010] at each level. Here `advanced_security` is optional and both switches may coexist.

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

**Required singleton:** If `advanced_security` is required, replace `Optional: true` with `Required: true` on the parent only. Keep `MaxItems: 1` and the same `AtLeastOneOf` group on both optional switches. The block count cannot tell whether the practitioner configured a switch. An explicit `false` counts; a default does not.

| Configuration | Optional parent | Required parent |
| --- | --- | --- |
| Block omitted | Accept | Reject |
| `advanced_security {}` | Reject | Reject |
| `advanced_security { assessment_enabled = false }` | Accept | Accept |
| Both switches configured with compatible values | Accept | Accept |

**Capability checks:** Suppose required `tier` is `Basic` or `Premium`. Only `Premium` supports detection and the conditional `Managed` choice from the [enum example][schema-enums]. In this variant use `validation.StringInSlice(serviceapi.PossibleValuesForMode(), false)` for required `target_mode` because all three values are writable. Assessment and explicit `false` are valid on either tier.

```hcl
tier        = "Basic"
target_mode = "Manual"
advanced_security {
  assessment_enabled = true
  detection_enabled  = false
}
```

Use `validateCapabilities` in place of `validateExampleConfig` in either [callback][impl-diff]. Check the resulting combination even on a tier-only change. Here only `true` matters, so a missing or unresolved switch cannot prove a violation. Do not defer a known invalid mode because the switch is unknown, or vice versa.

```go
func validateCapabilities(diff *pluginsdk.ResourceDiff) error {
	if !diff.NewValueKnown("tier") {
		return nil
	}
	const key = "advanced_security.0.detection_enabled"
	detection := diff.NewValueKnown(key) && diff.Get(key) == true
	managed := diff.NewValueKnown("target_mode") && diff.Get("target_mode") == "Managed"
	return checkTier(diff.Get("tier").(string), detection, managed)
}

func checkTier(tier string, detection, managed bool) error {
	if tier != "Premium" {
		if detection {
			return errors.New("`advanced_security.0.detection_enabled` requires `Premium` when true")
		}
		if managed {
			return errors.New("`target_mode` cannot be `Managed` outside `Premium`")
		}
	}
	return nil
}
```

Recheck resolved values before either write. For an illustrative request with a nullable security object, pass the decoded singleton slice and propagate the error before submission:

```go
func expandSecurity(tier, mode string, blocks []SecurityModel) (*Security, error) {
	if err := checkTier(tier, len(blocks) != 0 && blocks[0].DetectionEnabled, mode == "Managed"); err != nil {
		return nil, err
	}
	if len(blocks) == 0 {
		return nil, nil
	}
	return &Security{
		Assessment: pointer.To(blocks[0].AssessmentEnabled),
		Detection:  pointer.To(blocks[0].DetectionEnabled),
	}, nil
}
```

Disabling detection while downgrading is valid. Never silently turn it off. If the API forbids sending the property even as `false`, that is a different constraint.

<a name="schema-grouping"></a>

#### Grouping related settings

Suppose the Portal shows diagnostic logs, metrics and audit logging on one tab. On a large new resource, alphabetical ordering would scatter the diagnostic switches. Under [IMPL-SCHEMA-015], group logs and metrics under `monitoring` because one switch controls both. Keep `audit_logging_enabled` at the top level: it records changes to the resource even when monitoring is absent. Here audit logging defaults to off.

```hcl
audit_logging_enabled = true

monitoring {
  enabled = true

  logs {
    read_enabled = true
  }

  metrics {
    latency_enabled = true
  }
}
```

Removing the entire `monitoring` block leaves a valid audit-only configuration. Nesting the audit switch would force users to configure unrelated monitoring settings. Conversely, if `latency_metrics_enabled` already shipped at the top level, keep that path rather than moving it into `monitoring.metrics` for consistency.

**Nested singletons:** Here `monitoring.enabled` is required when `monitoring` is present. The optional `logs` and `metrics` blocks each need their own group. Each `.0` crosses a `TypeList` with `MaxItems: 1`. These paths do not work through sets or repeated blocks.

```go
"audit_logging_enabled": {
    Type:     pluginsdk.TypeBool,
    Optional: true,
    Default:  false,
},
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

`monitoring { enabled = false }` is not empty. Adding `logs {}` makes it invalid even if `metrics` is configured. `ExactlyOneOf` would incorrectly prohibit two switches in the same child. An unknown value inside `monitoring` can defer SDK validation of the whole list. With known inputs, the same schema rejects `logs {}`. Deferral alone is not a missing check or a reason to duplicate it in `CustomizeDiff`.

**Request and state:** The schema does not establish the service's parent-child behavior. Compare these cases against the [default mapping example][schema-none-conversion] and the actual writable API model:

| Transition | Evidence to check |
| --- | --- |
| Omit `monitoring` on Create | Does the operation accept absence, require an explicit disabled object, or inherit a setting? |
| Disable the parent with configured children | If the API retains their settings, preserve those selections through expansion and Read. If it forbids them, validate the combination instead of dropping them. |
| Remove only `logs` | Apply the verified reset to `logs` without resetting `metrics`. Preserve unrelated settings on the retrieved object. |
| Remove the parent | Verify how the request clears prior settings and how Read represents the result. Compare the serialized request, refreshed state, and next plan under [IMPL-PATCH-001] and [IMPL-PATCH-002]. |

#### Exclusive and repeated blocks

**Exclusive singleton:** Suppose an optional `limit` takes either a non-negative count or a percentage from 0 to 100. Omission is valid, `limit { count = 0 }` is valid, and supplying neither or both inside the block is invalid.

```go
"limit": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "count": {
                Type:         pluginsdk.TypeInt,
                Optional:     true,
                ExactlyOneOf: []string{"limit.0.count", "limit.0.percentage"},
                ValidateFunc: validation.IntAtLeast(0),
            },
            "percentage": {
                Type:         pluginsdk.TypeInt,
                Optional:     true,
                ExactlyOneOf: []string{"limit.0.count", "limit.0.percentage"},
                ValidateFunc: validation.IntBetween(0, 100),
            },
        },
    },
},
```

**Repeated blocks:** A managed resource accepts zero or more `rule` blocks. Each must configure `enabled`, `priority` or both. A `.0` path cannot cross this repeated list. Return the result of `validateRuleBlocks(metadata.ResourceDiff)` from typed [CustomizeDiff][impl-diff], or pass `diff` in an untyped callback. Check raw configuration before defaults under [IMPL-SCHEMA-013].

```go
func validateRuleBlocks(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	rules := raw.GetAttr("rule")
	if !rules.IsKnown() || rules.IsNull() {
		return nil
	}
	for i, rule := range rules.AsValueSlice() {
		if !rule.IsKnown() || rule.IsNull() {
			continue
		}
		enabled, priority := rule.GetAttr("enabled"), rule.GetAttr("priority")
		if !enabled.IsKnown() || !priority.IsKnown() {
			continue
		}
		if enabled.IsNull() && priority.IsNull() {
			return fmt.Errorf("at least one of `enabled` or `priority` must be set in `rule.%d`", i)
		}
	}
	return nil
}
```

`enabled = false` and `priority = 0` each suffice. An unknown first rule does not hide an empty `rule.1`. Checking `MinItems` or returning early on `!rules.IsWhollyKnown()` would miss that error.

<a name="schema-feature-flags"></a>

### SixPointOh Feature Flag Patterns

**One setting, two Terraform names.** Start with the [optional boolean schema][api-boolean-rename] under [IMPL-SCHEMA-019]. The same entries belong in typed `Arguments()` or an existing untyped resource's `Schema`. In 5.x both names are `Optional` and `Computed`, with reciprocal conflicts. In 6.0 only `scaling_enabled` remains, defaulting to `false`. This is a name-only change, not two Azure properties.

In this example omission on Create means `false` in both modes. During a 5.x update, omission of both names retains the existing setting. Verify those assumptions for the target. Use the checkout's [release flag][major-release-flag] only with disposable test state. `ARM_SIXPOINTZERO_BETA=true` can irreversibly change state; never enable it in production.

**Write the configured value.** In Create and Update, the [configuration check][explicitly-null-config] distinguishes a configured legacy `false` from an omitted argument. An alias populated by Read is not evidence of configuration. These are apply-time fragments for known inputs, not plan checks or complete callbacks.

For an existing untyped implementation, use the registered callback's `d`:

```go
func expandScalingEnabled(d *pluginsdk.ResourceData) bool {
    if !features.SixPointOh() && !pluginsdk.IsExplicitlyNullInConfig(d, "enable_scaling") {
        return d.Get("enable_scaling").(bool)
    }
    return d.Get("scaling_enabled").(bool)
}
```

For a typed resource, after a successful `metadata.Decode(&model)`, use `model.scalingEnabled(metadata.ResourceData)`. These are the relevant fields of the existing model:

```go
type ExampleItemModel struct {
    ScalingEnabled bool `tfschema:"scaling_enabled"`
    EnableScaling  bool `tfschema:"enable_scaling,removedInNextMajorVersion"`
}

func (m ExampleItemModel) scalingEnabled(d *pluginsdk.ResourceData) bool {
    if !features.SixPointOh() && !pluginsdk.IsExplicitlyNullInConfig(d, "enable_scaling") {
        return m.EnableScaling
    }
    return m.ScalingEnabled
}
```

Use the appropriate selector on Create and reuse it on Update. For a writable `*bool` property, assign `pointer.To(enabled)` even when `enabled` is `false`. On Update, change that property on the retrieved model only when the setting changes. Check both keys while both exist:

```go
changed := d.HasChange("scaling_enabled") || (!features.SixPointOh() && d.HasChange("enable_scaling"))
```

For example, after refresh both aliases might hold `true`. If the practitioner now sets `enable_scaling = false`, the unchanged replacement value must not mask that update. The reverse applies when changing the replacement. Check removal separately: the 6.0 default can produce a change that the 5.x computed fields did not.

**Read and import.** After handling lookup errors and checking the response model, map the returned boolean to both supported names, regardless of which name was configured. Import has no configuration to select from. For an untyped resource:

```go
func setScalingEnabled(d *pluginsdk.ResourceData, enabled bool) error {
    if err := d.Set("scaling_enabled", enabled); err != nil {
        return fmt.Errorf("setting `scaling_enabled`: %+v", err)
    }
    if !features.SixPointOh() {
        if err := d.Set("enable_scaling", enabled); err != nil {
            return fmt.Errorf("setting `enable_scaling`: %+v", err)
        }
    }
    return nil
}
```

For a typed resource, populate the existing state model before returning `metadata.Encode(&state)`:

```go
state.ScalingEnabled = enabled
if !features.SixPointOh() {
    state.EnableScaling = enabled
}
```

The [encoder][resource-encoder] skips the tagged field in 6.0. The tag neither selects the write value nor [upgrades stored state][migration-state]. If the new argument also changes type or supports additional choices, verify the conversion in each direction rather than copying this boolean mapping.

**Keep the test running.** Under [TEST-PATTERN-014], ordinary configurations use `scaling_enabled` in both modes. Here the existing `complete` builder is the one compatibility configuration. The fictional resource requires only `name` and has one optional setting.

```go
func (r ExampleItemResource) complete(data acceptance.TestData) string {
    if !features.SixPointOh() {
        return r.scalingConfig(data, "enable_scaling", true)
    }
    return r.scalingConfig(data, "scaling_enabled", true)
}

func (r ExampleItemResource) scalingConfig(data acceptance.TestData, key string, enabled bool) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_example_item" "test" {
  name = "acctest-%d"

  %s = %t
}
`, data.RandomInteger, key, enabled)
}
```

| Existing scenario | 5.x | 6.0 |
| --- | --- | --- |
| `complete(data)` | `enable_scaling = true` | `scaling_enabled = true` |
| Ordinary update using `scalingConfig(data, "scaling_enabled", enabled)` | `true` to `false` | `true` to `false` |

Keep the existence and import checks on successful applies ([TEST-PATTERN-002]). Check the expected `scaling_enabled` value in both modes: refresh and import could agree on the wrong default. A skip for a removed resource is not a substitute for testing a supported replacement. See [how to document the rename][api-rename-notice].

### Advanced Schema Validation Patterns

See [non-empty optional blocks][schema-capabilities], [singleton flattening][azure-flatten] and [nested raw values][azure-unknown-values]. The schema gives a block its type, but cannot tell you that its elements or their values are known during planning.

## Complex Schema Patterns

<a name="schema-cardinality"></a>

### Collection item limits

Under [IMPL-SCHEMA-009], suppose the service accepts an omitted `names` argument or exactly two non-empty strings in order. Omission is valid, but `[]`, one name and three names are not.

```go
"names": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    MinItems: 2,
    MaxItems: 2,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringIsNotEmpty,
    },
},
```

| Other verified cases | Schema settings |
| --- | --- |
| At least one name, no upper limit | `Required: true`, `MinItems: 1` |
| Zero to three rules | `Optional: true`, `MaxItems: 3` |
| Two to twelve blocks | `Required: true`, `MinItems: 2`, `MaxItems: 12` |
| One optional [configuration block][schema-capabilities] | `Optional: true`, `MaxItems: 1` |
| No verified limit | Leave both unset and identify any unresolved constraint. |
| A lookup reports the same names as a computed-only list | `Computed: true`, neither bound |
| An upgrader only decodes the previous list | Preserve its historical type and element shape without adding bounds. |

For optional repeated blocks with `MinItems: 2`, omission is valid. One known block fails provider validation even though Terraform Core sees a minimum of zero. An unknown count is not evidence of a violation.

<a name="schema-fixed-settings"></a>

### Fixed settings in an API list

Under [IMPL-SCHEMA-016], establish what identifies one setting before choosing the Terraform shape. An SDK slice alone establishes neither uniqueness nor precedence. If the evidence is insufficient, identify what is unknown under [IMPL-EVID-002] rather than assuming the first or last entry wins.

Suppose a new resource requires exactly one positive retention period in days for each of two states. The API accepts and returns the pair in either order. Repeated blocks could assign both 30 and 5 days to `Completed`. Instead, give each state one field:

```hcl
retention_policy {
  completed_retention_period_in_days   = 30
  in_progress_retention_period_in_days = 7
}
```

```go
"retention_policy": {
    Type:     pluginsdk.TypeList,
    Required: true,
    MinItems: 1,
    MaxItems: 1,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "completed_retention_period_in_days": {
                Type:         pluginsdk.TypeInt,
                Required:     true,
                ValidateFunc: validation.IntAtLeast(1),
            },
            "in_progress_retention_period_in_days": {
                Type:         pluginsdk.TypeInt,
                Required:     true,
                ValidateFunc: validation.IntAtLeast(1),
            },
        },
    },
},
```

The typed resource model holds `RetentionPolicy []RetentionPolicyModel` tagged `tfschema:"retention_policy"`. Here `RetentionPeriod` represents the API element. Create and Update send both settings. Read reconstructs the block by state, not position. Propagate mapping errors before sending the request or writing state.

```go
type RetentionPolicyModel struct {
    CompletedDays  int64 `tfschema:"completed_retention_period_in_days"`
    InProgressDays int64 `tfschema:"in_progress_retention_period_in_days"`
}

type RetentionPeriod struct {
    State string
    Days  int64
}

func expandRetentionPolicy(input []RetentionPolicyModel) ([]RetentionPeriod, error) {
    if len(input) != 1 {
        return nil, fmt.Errorf("expected one `retention_policy` block, got %d", len(input))
    }
    return []RetentionPeriod{
        {State: "Completed", Days: input[0].CompletedDays},
        {State: "InProgress", Days: input[0].InProgressDays},
    }, nil
}

func flattenRetentionPolicy(input []RetentionPeriod) ([]RetentionPolicyModel, error) {
    days := make(map[string]int64, len(input))
    for _, period := range input {
        if _, exists := days[period.State]; exists {
            return nil, fmt.Errorf("reading `retention_policy`: duplicate state `%s`", period.State)
        }
        days[period.State] = period.Days
    }
    if len(days) != 2 || days["Completed"] < 1 || days["InProgress"] < 1 {
        return nil, fmt.Errorf("reading `retention_policy`: expected positive periods for `Completed` and `InProgress` only")
    }
    return []RetentionPolicyModel{{CompletedDays: days["Completed"], InProgressDays: days["InProgress"]}}, nil
}
```

**Repeatable objects:** If users define ordered rules with distinct names, keep the repeated blocks. See [duplicate validation][schema-collections] and the [provider check for unique names and order values][rule-uniqueness]. Do not apply the two-state example to a shipped collection or infer that every repeated value is invalid.

<a name="schema-collections"></a>

### Choosing a list or set

Under [IMPL-SCHEMA-009A], start with a list for a new field. A limit of three rules says nothing about how to identify them. A `TypeMap` remains appropriate for keyed values.

**Reject duplicates.** Suppose `aliases` accepts any non-empty strings, compares them case-sensitively and preserves their sequence on GET. A repeated name is a configuration error, not an instruction to discard one copy.

```go
"aliases": {
    Type:     pluginsdk.TypeList,
    Optional: true,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringIsNotEmpty,
    },
},
```

The element validator checks one name. The Plugin SDK rejects `ValidateFunc` on the list itself. Call this check from [CustomizeDiff][impl-diff] with the resource diff. Here the schema guarantees a list of strings. An unknown name does not hide two known duplicates ([IMPL-SCHEMA-013]).

```go
func validateAliases(diff *pluginsdk.ResourceDiff) error {
	raw := diff.GetRawConfig()
	if !raw.IsKnown() || raw.IsNull() {
		return nil
	}
	aliases := raw.GetAttr("aliases")
	if !aliases.IsKnown() || aliases.IsNull() {
		return nil
	}
	seen := make(map[string]bool)
	for _, alias := range aliases.AsValueSlice() {
		if !alias.IsKnown() || alias.IsNull() {
			continue
		}
		name := alias.AsString()
		if seen[name] {
			return fmt.Errorf("`aliases` must not contain duplicate name `%s`", name)
		}
		seen[name] = true
	}
	return nil
}
```

**Require membership semantics.** Suppose `member_ids` accepts any non-empty opaque strings, not ARM resource IDs. `["b", "a", "b"]` and `["a", "b"]` select the same members at plan time. Repeated IDs are valid and reordering must not plan changes. Rejecting duplicates or sorting only on Read cannot implement that behavior.

```go
"member_ids": {
    Type:     pluginsdk.TypeSet,
    Required: true,
    Elem: &pluginsdk.Schema{
        Type:         pluginsdk.TypeString,
        ValidateFunc: validation.StringIsNotEmpty,
    },
},
```

**Preserve an existing normalized key.** In a `TypeSet` using [set.HashIPv6Address][ipv6-set-key], `2001:db8::1` and `2001:0db8:0000:0000:0000:0000:0000:0001` identify the same address. Add `2001:db8::2` and the set has two members in either input order. The same three strings in `member_ids` above are three distinct IDs.

Check the serialized Create and Update requests as well as final state under [IMPL-WF-001C]. Here the expander normalizes each member, so the request contains `2001:db8::1` and `2001:db8::2` once each. Replacing the set key with exact string matching would send `2001:db8::1` twice. If the service returns those three entries, both managed and data source Read still produce two set members, hiding the duplicate write.

For [existing nested sets][impl-flatten], check the actual membership key before relying on distinct Go objects. A helper extraction or field rename does not justify converting a shipped set to a list.

<a name="schema-sensitive"></a>

### Sensitive Field Patterns

Under [IMPL-SCHEMA-017], distinguish what Terraform displays from what it stores. Here the practitioner supplies a password and the provider returns a connection string containing a secret. Both need redaction. These excerpts show the field roles and sensitivity flags only; use the service's password validator under [IMPL-SCHEMA-005].

```go
"password": {
    Type:      pluginsdk.TypeString,
    Required:  true,
    Sensitive: true,
},

"connection_string": {
    Type:      pluginsdk.TypeString,
    Computed:  true,
    Sensitive: true,
},
```

**Display and storage.** Terraform hides these values in normal plan and apply output. The [sensitive flag][sensitive-flag] does not encrypt them. A saved plan can contain the password, and state can contain both values. Protect those files independently. [Provider errors and debug logs][security-sensitive-data] can expose values even when the CLI redacts the corresponding field.

**Write-only alternative.** The [required choice below][schema-write-only] preserves the minimum of one password even though each individual argument becomes optional. Terraform omits the write-only argument value from the planned and stored resource attributes, not the version trigger or an independently returned connection string. A computed result cannot be a write-only argument.

<a name="schema-boundary"></a>

### Inline Versus Separate Resource Decision

Under [IMPL-WF-009], compare what the user needs to manage. These examples assume the stated API behavior, not a naming convention.

| Verified behavior | Proposed Terraform shape |
| --- | --- |
| The parent selects a destination on creation. It has one destination, no independent attachment and no separate permissions. | Keep `destination_id` on the parent. Group related delivery settings in a `delivery` block if needed. |
| A named destination has its own lifecycle and other parents can use it. | Manage the destination as a separate resource. Referencing it does not itself warrant an association. |
| An operator can grant or revoke one destination binding without managing either endpoint. The binding has its own API. | Give each binding a separate association with `parent_id` and `destination_id`. Protect and read the binding, not the destination. |
| A separate team exclusively manages individual memberships through a shared parent API. | Configure `parent_id` and `member_key` on the association. Omit `member_keys` from the parent schema and [preserve the current list on parent writes][impl-associations]. |

**Read-only visibility.** If users need the current memberships as a parent output, `member_keys` can be `Computed` only. `Optional` with `Computed` still lets users configure the list and would compete with the exclusive owner.

**Coordinated detachment.** Suppose each publisher must supply its destinations on Create. A destination cannot be deleted while any publisher refers to it. The existing design uses one association per destination to verify the listed links and detach them before destruction. These are excerpts from the same configuration:

```hcl
resource "azurerm_example_publisher" "primary" {
  destination_ids = [azurerm_example_destination.target.id]
}

resource "azurerm_example_destination_association" "target" {
  destination_id = azurerm_example_destination.target.id
  publisher_ids  = [azurerm_example_publisher.primary.id]
}
```

The references put the association after both endpoints on creation and before them on destruction. The publisher establishes the link; the association does not attach it again. Removing only the association while the publisher still requests the destination can plan a reattachment. This is not a template for giving two resources independent control of the same list.

### Resource Identity and Write-Only Attribute Patterns

- For new managed resources, see [IMPL-WF-002] in the [implementation contract](../../contracts/implementation.md).
- If current resource-identity generator limitations or unsupported identity types mean Resource Identity genuinely cannot be implemented, explain that in the PR instead of silently omitting it.
- Typed resources that support resource identity should implement `sdk.ResourceWithIdentity`, set identity data immediately after `metadata.SetID(id)` in create, and set it again during read before encoding state.
- Untyped resources should pair `pluginsdk.GenerateIdentitySchema(...)` with `pluginsdk.ImporterValidatingIdentity(...)` and `pluginsdk.SetResourceIdentityData(...)` in create and read.
- Resource identity tests are generator-driven. Add the `go:generate` resource-identity test comment near the imports and map every ID segment through either `-properties` or `-compare-values`; if the resource ID omits `subscription_id`, use `-no-subscription-id`.
- Resource identity generation currently does not support composite resource IDs or custom IDs outside `commonids` and `go-azure-sdk`, and numeric ID segment names can produce incorrect snake_case field names.

<a name="schema-write-only"></a>

### Write-only value sources

Under [IMPL-SCHEMA-017], first check a configuration with neither value. These Terraform 1.11+ excerpts show the relationships only. Keep the applicable password validation.

**Omission allowed.** For a resource that can generate a password, neither input is necessary.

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

**One value required.** For the previously required [password][schema-sensitive], replace the two value entries above. Keep `password_wo_version` exactly as shown. Conflicts alone would allow an empty configuration; leaving `password` required would prevent switching.

```go
"password": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    Sensitive:    true,
    ExactlyOneOf: []string{"password", "password_wo"},
},
"password_wo": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    WriteOnly:    true,
    ExactlyOneOf: []string{"password", "password_wo"},
    RequiredWith: []string{"password_wo_version"},
},
```

Both schemas accept `password` alone or `password_wo` with version `1`. Both reject two values, either half of the write-only pair alone and a configured version of `0`. See [Create retrieval][impl-create-inputs] for the request mapping.

| Different source requirement | Worked example |
| --- | --- |
| Only default creation needs a password | Keep the optional conflicts and pairing above. The [mode check][wo-mode] rejects default creation if both sources are absent. A restore that permits omission needs no dummy password. |
| Only the write-only pair is supported and mandatory | The [required pair][wo-required] declares both fields `Required: true` without a choice group. Omitting either fails. |
| An optional pair has a similarly named computed output | The [association schema][wo-computed] accepts the pair or neither. The returned ID is not a configurable alternative and does not satisfy the pair. |

**Nested sources.** For a [singleton list][schema-capabilities] named `rule`, prefix every relationship path above with `rule.0.`. For a repeated configurable `rule` list, each element has a required `name` and the three optional fields above. Keep the field validators but omit the relationship flags. Here each rule requires one source:

```hcl
rule {
  name     = "east"
  password = var.east_password
}
rule {
  name                = "west"
  password_wo         = var.west_password
  password_wo_version = 1
}
```

In the [repeated-block loop][schema-capabilities] in `CustomizeDiff`, replace the `enabled` and `priority` checks with the following. Set `requirePassword` to `true` for this example or `false` when omission is allowed. If the mode is unknown, defer the minimum until resolved, not the pairing or exclusivity checks.

```go
password := rule.GetAttr("password")
wo := rule.GetAttr("password_wo")
version := rule.GetAttr("password_wo_version")
if wo.IsKnown() && version.IsKnown() && wo.IsNull() != version.IsNull() {
    return fmt.Errorf("`password_wo` and `password_wo_version` must be set together in `rule.%d`", i)
}
if !password.IsKnown() {
    continue
}
var pairPresent bool
switch {
case wo.IsKnown():
    pairPresent = !wo.IsNull()
case version.IsKnown():
    pairPresent = !version.IsNull()
default:
    continue
}
if !password.IsNull() && pairPresent {
    return fmt.Errorf("`password` cannot be set with the write-only pair in `rule.%d`", i)
}
if requirePassword && password.IsNull() && !pairPresent {
    return fmt.Errorf("`password` or `password_wo` must be set in `rule.%d`", i)
}
```

If `password_wo` is unknown, its known version constrains which combinations can still be valid. It does not supply a password. Removing only the version from `west` fails at `rule.1` even if both fields are present in `east`. A no-op apply need not rerun validation. Do not force a write to recheck an unknown.

**Switching sources and rotating.** For the required choice above, neither source accepts an empty password. These Update excerpts use `d` for the Plugin SDK resource data and `model` for the decoded plan. The request starts without a password. Switching to the write-only source removes the ordinary value. Switching back removes the version, so both change checks can run, but the null write-only value leaves the selected ordinary password intact.

```go
if d.HasChange("password") && model.Password != "" {
    properties.Password = pointer.To(model.Password)
}
if d.HasChange("password_wo_version") {
    value, err := pluginsdk.GetWriteOnly(d, "password_wo", cty.String)
    if err != nil {
        return err
    }
    if !value.IsNull() {
        properties.Password = pointer.To(value.AsString())
    }
}
```

Increment the version when rotating. Both `1` to `2` and `2` to `1` are changes. With the version fixed, changing only the write-only value does not schedule Update. A simultaneous tags edit can run Update with the new value available in raw configuration, but neither branch above sends it.

**Successful Read.** For the required choice above, map the GET response into a fresh state model. If GET returns the password, `state.Password` holds that value. Set `passwordWithheld` only when the API is known to withhold the password, not merely because the property is absent. The model has no `password_wo` field.

Follow the [typed version mapping][wo-read]. This schema requires a positive version for the write-only pair. When that pair is active, [clear the ordinary field][wo-returned-read] before encoding, even if GET returned the password.

```go
d := metadata.ResourceData
state.PasswordWOVersion = int64(d.Get("password_wo_version").(int))
if state.PasswordWOVersion > 0 {
    state.Password = ""
} else if passwordWithheld {
    state.Password = d.Get("password").(string)
}
return metadata.Encode(&state)
```

| Selected source | GET withholds the password | GET returns the password |
| --- | --- | --- |
| `password` | Retain the saved ordinary input. | Refresh `password` from GET. |
| `password_wo` with version `2` | Keep `2` without restoring a stale `password`. | Keep `2` and leave `password` empty. |

On [rotation and both switches][wo-returned-tests], check the final `password` and trigger, not just the null `password_wo`. Both reviews report a proven copy into `password` once as an Issue. Preserve ordinary sensitive state and an [independent sensitive result][schema-sensitive] such as `connection_string`. Their persistence alone is not a finding.

Switching back to the ordinary input clears the trigger. Import without prior values cannot establish which source was used. If GET withholds the password, leave it empty and do not invent a version. Do not infer the selected source from a zero trigger: the SDK can return zero for omission and a [shipped schema][wo-legacy] can also accept explicit zero.

**Removing a singleton.** Here `settings` is optional with `MaxItems: 1`. When present it requires `token_wo` and its version. This endpoint removes settings with an explicit flag and preserves an omitted token. The label can change independently. Removing the block can change the version even though `settings.0.token_wo` no longer exists:

```go
if len(model.Settings) == 0 {
    if d.HasChange("settings") {
        payload.RemoveSettings = pointer.To(true)
    }
} else {
    if d.HasChange("settings.0.label") {
        payload.Label = pointer.To(model.Settings[0].Label)
    }
    if d.HasChange("settings.0.token_wo_version") {
        value, err := pluginsdk.GetWriteOnly(d, "settings.0.token_wo", cty.String)
        if err != nil {
            return err
        }
        if value.IsNull() {
            return errors.New("`settings.0.token_wo` is required when `settings` is configured")
        }
        payload.Token = pointer.To(value.AsString())
    }
}
```

**Validation is not a write.** In a different resource, entering external mode requires a configured token. This check does not populate the request. The rotation path still checks the version independently.

```go
if d.HasChange("mode") && model.Mode == "External" {
    value, err := pluginsdk.GetWriteOnly(d, "token_wo", cty.String)
    if err != nil {
        return err
    }
    if value.IsNull() {
        return errors.New("`token_wo` is required when `mode` is `External`")
    }
}
```

**Required resubmission.** Suppose the binding API requires a token when changing targets and guarantees that `rotate: false` only verifies it, never replaces it. Here `token_wo` and its version are required. The target and rotation share a request. The explicit `false` survives serialization. A tags-only edit sends none of these fields:

```go
rotate := d.HasChange("token_wo_version")
changeTarget := d.HasChange("target_id")
if changeTarget {
    payload.TargetId = pointer.To(model.TargetId)
}
if rotate || changeTarget {
    value, err := pluginsdk.GetWriteOnly(d, "token_wo", cty.String)
    if err != nil {
        return err
    }
    if value.IsNull() {
        return errors.New("`token_wo` is required for the binding")
    }
    payload.Token = pointer.To(value.AsString())
    payload.Rotate = pointer.To(rotate)
}
```

The absence of a token in a GET response establishes neither of those API guarantees.

On Create there is no prior version to compare. On Read retain the configured version even if Azure cannot return it. See [rotation and source switching][tests-write-only] for the separate import comparison.

## Field Naming Standards

### Descriptive Field Names

```go
// PREFERRED - Descriptive and clear
"log_scrubbing_rule": {
    Type:     pluginsdk.TypeList,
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
    Type:     pluginsdk.TypeList,
    Optional: true,
},
"rule": {  // Too vague - what kind of rule?
    Type:     pluginsdk.TypeList,
    Optional: true,
},
```

<a name="schema-consistency"></a>

### Consistency Across Resources

Use [IMPL-SCHEMA-014] for the name and [IMPL-SCHEMA-003] for the validator. The [basic field][schema-fields] uses `timeout_in_seconds` and `IntBetween(1, 3600)` because every integer in that interval is valid. Suppose a second operation accepts retry intervals of only 5, 15, or 30 seconds and an ISO 8601 retention period from one to twelve hours:

```go
"retention_period": {
    Type:         pluginsdk.TypeString,
    Optional:     true,
    ValidateFunc: validation.ISO8601DurationBetween("PT1H", "PT12H"),
},

"retry_interval_in_seconds": {
    Type:         pluginsdk.TypeInt,
    Optional:     true,
    ValidateFunc: validation.IntInSlice([]int{5, 15, 30}),
},
```

`PT2H` already carries its unit. The interval needs a unit in its name, but `IntBetween(5, 30)` would incorrectly accept `10`. If an existing resource exposes `response_timeout_seconds`, preserve that public key during maintenance. Check its own limits and trace the units through writes and refreshed state. A resource property is not the provider's CRUD deadline.

**Different wire units:** For this [existing `size_in_tb` argument][pool-schema], `2` is within 1-2048. [Create][pool-create] and [Update][pool-update] widen to `int64` before multiplying by 1024 four times: `2199023255552` bytes. [Read][pool-read] reverses the conversion so Terraform sees `2`, not a perpetual change. Check the operation's units and range before reusing that factor.

<a name="schema-order"></a>

### Field Ordering Standards

Apply [IMPL-SCHEMA-002] in the [implementation contract](../../contracts/implementation.md) to the actual Create or lookup ID. These examples omit fixed prefixes and provider-supplied segments. Braces identify Terraform arguments.

| ID path or lookup | Declaration order |
| --- | --- |
| `resourceGroups/{resource_group_name}/parents/{parent_name}/children/{name}` | `name`, `resource_group_name`, `parent_name` for both the resource and a lookup using those inputs. Computed `location` stays with the outputs. |
| `locations/{location}/parents/{parent_name}/children/{name}` | `name`, `location`, `parent_name`. The configurable location supplies an ID segment, so declare it only once, before `parent_name`. |
| `{parent_resource_id}/bindings/{binding_key}` with configurable `location`, required `mode` and `capacity`, optional `tags` and `zone_enabled` | `binding_key`, `parent_resource_id`, `location`, `capacity`, `mode`, `zone_enabled`, `tags`. The parent ID supplies the whole prefix. |
| A lookup returns a service-generated ID. Its required filters are `name` and `category`. | `category`, `name`. Neither filter supplies an ID segment. |

If an existing schema starts with `name`, `parent_name`, `resource_group_name`, adding optional `enabled` before `tags` does not move either parent.

For a data source that looks up `name` and returns four computed fields, adding `zones` puts it immediately before `tags`:

| Go declaration | Field order |
| --- | --- |
| Typed `Arguments()` | `name` |
| Typed `Attributes()` | `access_tier`, `location`, `zones`, `tags` |
| Untyped `Schema` | `name`, `access_tier`, `location`, `zones`, `tags` |

This typed resource uses the [basic fields][schema-fields] above. Its ID ends with `name` and is scoped to `resource_group_name`.

```go
func (r ServiceResource) Arguments() map[string]*pluginsdk.Schema {
    return map[string]*pluginsdk.Schema{
        "name": {
            Type:         pluginsdk.TypeString,
            Required:     true,
            ForceNew:     true,
            ValidateFunc: validate.ServiceName,
        },
        "resource_group_name": commonschema.ResourceGroupName(),
        "location":            commonschema.Location(),

        "enabled": {
            Type:     pluginsdk.TypeBool,
            Optional: true,
            Default:  true,
        },
        "timeout_in_seconds": {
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

<a name="schema-names"></a>

### Upstream Property Naming Rules

Apply [IMPL-SCHEMA-014] to each public path. The same ID can have different spellings on different surfaces:

| Terraform schema history | Name to use |
| --- | --- |
| Managed argument shipped as `loadbalancer_id` | Keep `loadbalancer_id` through a [package move][migration-package-move] or SDK conversion. |
| New List filter for the same Load Balancer ID, registered target shortened to `lb` | `load_balancer_id`, not `lb_id` or `loadbalancer_id`. |
| New reference to a Load Balancer Backend Address Pool | `load_balancer_backend_address_pool_id`, not `backend_address_pool_id`. |
| A new block replaces `vm_sizes` in an approved transition | `virtual_machine_size`, not `vm_size` or `virtualmachine_size`. Keep the old path for its compatibility period. |
| New `ResilientVMCreationEnabled` setting beside a shipped `vm` key | `resilient_virtual_machine_creation_enabled`. Leave the SDK member unchanged. |
| Users configure retention rules in the Portal; the API calls the criteria `taggingCriteria` | Name the new block `retention_rule`. Map it to the API criteria; it does not configure Azure tags. |
| Suppose the CLI is the primary interface and calls `maxParallel` `--worker-count` | Use `worker_count` for a new argument. Keep `max_parallel` if already shipped. Both map to the unchanged API member. |

**Scoped naming exception:** Suppose `copy.worker_pool_id` already identifies the destination. A documented decision permits `copy.source_pool_id` for the new source in that block only. Compare three proposed paths under [IMPL-EVID-002]:

| New path | Evidence | Authoring and review outcome |
| --- | --- | --- |
| `copy.source_pool_id` | The decision explicitly covers this source. | Use `source_pool_id`. No finding. |
| `schedule.pool_id` | The validator and request both identify a Worker Pool. The `copy` exception does not apply. | Use `schedule.worker_pool_id`. Each review reports the missing `worker` qualifier once as an Issue. |
| `policy.pool_id` | The validator accepts any resource ID and the request passes it through unchanged. | State that the referenced resource type is unknown. Do not guess a replacement, assume an exception or raise a naming finding. |

Carry each spelling through its schema, model tag, mappings, tests and documentation. Use `resource_group_name` rather than `rg_name`, but keep established terms such as `mtls_required` and `data_storage_size_in_gb`. See [units of measure][schema-consistency].

- Use `_enabled` for booleans by default, but prefer more accurate stateful names such as `mtls_required` or `terms_of_service_accepted` when `_enabled` would be awkward or misleading.
- Flip negative API booleans into affirmative provider names and avoid `is_` or `no_` prefixes in public schema.
- Other suffixes can identify an encoding (`_base64`), time reference (`_in_utc`), or percentage (`_percentage`).

<a name="schema-collection-names"></a>

### Collection names

Compare the [three upstream Go schemas][collection-names] under [IMPL-SCHEMA-016]. All use `TypeList`. In this rule set, each `rule` block configures one object, while `allowed_ip_ranges` supplies several strings in one argument:

```hcl
allowed_ip_ranges = ["192.0.2.0/24", "198.51.100.0/24"]

rule { name = "east" }
rule { name = "west" }
```

The lookup returns both objects in computed-only `rules`. For the order shown, `data.azurerm_example_rule_set.example.rules[*].name` returns `["east", "west"]`.

An `Optional` + `Computed` block that users configure is still `rule`. A computed singleton wrapped in a list does not return multiple objects. If the configured block already shipped as `rules`, keep that spelling under [IMPL-SCHEMA-014].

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

## Testing Schema Patterns

### Advanced Configuration Testing

Suppose the service preserves the [nested monitoring settings][schema-grouping] while monitoring is disabled. Both helpers configure log reads and latency metrics. Only `monitoring.enabled` changes. Check the child selections after disabling the parent; the parent flag alone cannot prove retention.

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
                check.That(data.ResourceName).Key("monitoring.0.logs.0.read_enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.metrics.0.latency_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.advancedConfigurationDisabled(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("monitoring.0.enabled").HasValue("false"),
                check.That(data.ResourceName).Key("monitoring.0.logs.0.read_enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.metrics.0.latency_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
    })
}
```

<a name="schema-removal"></a>

### Field Removal ForceNew Testing

Suppose this importable resource requires only `name`. Its optional `irreversible_feature_enabled` defaults to `false`, and `CustomizeDiff` forces replacement on a change from `true` to `false`. The [two configurations][schema-helpers] change only that argument, from `true` to omitted. Verify that omission really produces this transition for the target resource.

Under [TEST-PATTERN-002], check the action before applying the second configuration. Here `resource` and `plancheck` are `github.com/hashicorp/terraform-plugin-testing/helper/resource` and `github.com/hashicorp/terraform-plugin-testing/plancheck`.

```go
func TestAccResource_irreversibleFeature_removalForcesReplacement(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTestIgnoreRecreate(t, r, []acceptance.TestStep{
        {
            Config: r.withIrreversibleFeature(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("irreversible_feature_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withoutIrreversibleFeature(data),
            ConfigPlanChecks: resource.ConfigPlanChecks{
                PreApply: []plancheck.PlanCheck{
                    plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace),
                },
            },
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("irreversible_feature_enabled").HasValue("false"),
            ),
        },
        data.ImportStep(),
    })
}
```

The action check accepts either replacement order and rejects an update or a replacement at another address. It cannot tell which field caused replacement. Changing a `ForceNew` name at the same time would let this test pass even if the feature check broke. The final `false` checks the result, not how Terraform got there. Expect an empty follow-up plan. See [replacement checks][tests-replacement] for the difference between the runners.

<a name="schema-optional-computed"></a>

### Optional+Computed Field Testing

**Omission on Create is not removal.** This importable resource already shipped with required `name` and `sku_name` arguments. Keep those paths. Its mutable `mode` has a tier-dependent default. For the `Regional` tier, the service selects `Standard` on Create and also accepts `Enhanced` and `Premium`. The following field illustrates [IMPL-SCHEMA-001]:

```go
"mode": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    // NOTE: O+C The service selects a different default per tier.
    Computed:     true,
    ValidateFunc: validation.StringInSlice([]string{"Standard", "Enhanced", "Premium"}, false),
},
```

**Remove only `mode` after setting `Premium`.** The same schema can produce different outcomes:

| Intended behavior | Plan and write | Expected state |
| --- | --- | --- |
| Stop managing the value | The plan retains `Premium`. With no other changes, Update does not run. | `Premium` while the remote setting is unchanged. |
| Restore the tier default | On this existing resource, `CustomizeDiff` detects known omission on `Regional` and uses `SetNew` to plan `Standard`. Update sends `Standard` and Read returns it. | `Standard`, then an empty plan. |

**Reset case only.** Call this helper from [CustomizeDiff][impl-diff] with the Plugin SDK diff (`metadata.ResourceDiff` in a typed callback). Here `sku_name` is required, known on the applicable path and replacement-only. The default is known for `Regional`. Leave Create, other tiers, explicit values and unknown expressions alone ([IMPL-SCHEMA-013]).

```go
func planModeReset(diff *pluginsdk.ResourceDiff) error {
    if diff.Id() == "" {
        return nil
    }
    raw := diff.GetRawConfig()
    if !raw.IsKnown() || raw.IsNull() {
        return nil
    }
    tier, mode := raw.GetAttr("sku_name"), raw.GetAttr("mode")
    if !tier.IsKnown() || tier.IsNull() || tier.AsString() != "Regional" || !mode.IsKnown() || !mode.IsNull() {
        return nil
    }
    if diff.Get("mode") != "Standard" {
        if err := diff.SetNew("mode", "Standard"); err != nil {
            return fmt.Errorf("planning reset of `mode`: %+v", err)
        }
    }
    return nil
}
```

In either case, after decoding the typed model and retrieving the writable properties, Update applies the effective change:

```go
if metadata.ResourceData.HasChange("mode") {
    props.Mode = pointer.To(model.Mode)
}
```

The [focused update test][tests-update] exercises the reset using the [helpers below][schema-helpers]. Without the plan change, a reset implemented only in Update would never run on removal alone. Changing another setting in the same step could hide that defect.

For a different field, check the actual Read mapping. A missing key, an empty collection, and a returned default need different assertions. If the resource requires an explicit empty collection to clear a setting, test that input separately from omission.

## Test Configuration Helpers

<a name="schema-helpers"></a>

### Advanced Pattern Helpers

`basic` and `withMode` belong to the [mode example][schema-optional-computed]. The last two helpers illustrate a [different schema][schema-removal] that requires only `name`.

```go
func (r ResourceResource) basic(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name     = "acctest-%d"
  sku_name = "Regional"
}
`, data.RandomInteger)
}

func (r ResourceResource) withMode(data acceptance.TestData, mode string) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name     = "acctest-%d"
  sku_name = "Regional"
  mode     = %q
}
`, data.RandomInteger, mode)
}

func (r ResourceResource) withIrreversibleFeature(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name                         = "acctest-%d"
  irreversible_feature_enabled = true
}
`, data.RandomInteger)
}

func (r ResourceResource) withoutIrreversibleFeature(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name = "acctest-%d"
}
`, data.RandomInteger)
}
```

## Related Implementation Guidance (On-Demand)

### **Core Implementation**
- **Implementation Guide**: [implementation-guide.md](./implementation-guide.md) - Complete implementation patterns with schema integration
- **Azure Patterns**: [azure-patterns.md](./azure-patterns.md) - Azure-specific schema behaviors and the "None" pattern

### **Testing & Validation**
- **Testing Guidelines**: [testing-guidelines.md](../testing/testing-guidelines.md) - Schema validation testing patterns
- **Error Patterns**: [error-patterns.md](./error-patterns.md) - Schema validation error handling

### **Documentation & Standards**
- **Documentation**: [Field and validation rules](../../contracts/documentation.md) with links to worked examples
- **Provider Guidelines**: [provider-guidelines.md](./provider-guidelines.md) - Azure provider schema standards

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-001]: ../../rules/implementation/IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-002]: ../../rules/implementation/IMPL-SCHEMA-002.md#impl-schema-002
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-007]: ../../rules/implementation/IMPL-SCHEMA-007.md#impl-schema-007
[IMPL-SCHEMA-008]: ../../rules/implementation/IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-009]: ../../rules/implementation/IMPL-SCHEMA-009.md#impl-schema-009
[IMPL-SCHEMA-009A]: ../../rules/implementation/IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-010]: ../../rules/implementation/IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-SCHEMA-012]: ../../rules/implementation/IMPL-SCHEMA-012.md#impl-schema-012
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-014]: ../../rules/implementation/IMPL-SCHEMA-014.md#impl-schema-014
[IMPL-SCHEMA-015]: ../../rules/implementation/IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-SCHEMA-016]: ../../rules/implementation/IMPL-SCHEMA-016.md#impl-schema-016
[IMPL-SCHEMA-017]: ../../rules/implementation/IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-SCHEMA-019]: ../../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002]: ../../rules/implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-009]: ../../rules/implementation/IMPL-WF-009.md#impl-wf-009
[TEST-PATTERN-002]: ../../contracts/testing.md#test-pattern-002
[TEST-PATTERN-005]: ../../contracts/testing.md#test-pattern-005
[TEST-PATTERN-014]: ../../contracts/testing.md#test-pattern-014
[TEST-WF-006]: ../../contracts/testing.md#test-wf-006

<!-- Internal Section Anchors -->

[schema-capabilities]: #schema-capabilities
[schema-collections]: #schema-collections
[schema-consistency]: #schema-consistency
[schema-enums]: #schema-enums
[schema-fields]: #schema-fields
[schema-fixed-settings]: #schema-fixed-settings
[schema-grouping]: #schema-grouping
[schema-helpers]: #schema-helpers
[schema-none]: #schema-none
[schema-none-conversion]: #schema-none-conversion
[schema-optional-computed]: #schema-optional-computed
[schema-removal]: #schema-removal
[schema-sensitive]: #schema-sensitive
[schema-sku]: #schema-sku
[schema-write-only]: #schema-write-only

<!-- Cross-Document Section Anchors -->

[api-boolean-rename]: ./api-evolution-patterns.md#api-boolean-rename
[api-rename-notice]: ./api-evolution-patterns.md#api-rename-notice
[api-versions]: ./api-evolution-patterns.md#api-versions
[azure-flatten]: ./azure-patterns.md#azure-flatten
[azure-flatten-example]: ./azure-patterns.md#azure-flatten-example
[azure-raw-config]: ./azure-patterns.md#azure-raw-config
[azure-sku]: ./azure-patterns.md#azure-sku
[azure-unknown-values]: ./azure-patterns.md#azure-unknown-values
[azure-update-method]: ./azure-patterns.md#azure-update-method
[impl-associations]: ./implementation-guide.md#impl-associations
[impl-create-inputs]: ./implementation-guide.md#impl-create-inputs
[impl-diff]: ./implementation-guide.md#impl-diff
[impl-flatten]: ./implementation-guide.md#impl-flatten
[impl-schema-rules]: ../../contracts/implementation.md#impl-schema-rules
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[migration-package-move]: ./migration-guide.md#migration-package-move
[migration-state]: ./migration-guide.md#migration-state
[security-sensitive-data]: ./security-compliance.md#security-sensitive-data
[tests-replacement]: ../testing/testing-guidelines.md#tests-replacement
[tests-update]: ../testing/testing-guidelines.md#tests-update
[tests-write-only]: ../testing/testing-guidelines.md#tests-write-only

<!-- External Sources and Examples -->

[collection-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/contributing/topics/reference-naming.md#singular-and-plural-block-property-naming-conventions
[explicitly-null-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/explicitly_null_config.go
[ipv6-set-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/set/set.go#L44-L58
[major-release-flag]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/features/six_point_oh.go
[pool-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_create.go#L42-L53
[pool-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_read.go#L52-L55
[pool-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_schema.go#L49-L54
[pool-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_pool/r_update.go#L31-L37
[profile-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/resource.go#L99-L121
[profile-expand]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/r_expand.go#L179-L224
[profile-flatten]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/r_flatten.go#L114-L144
[profile-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/databricks/resources/databricks_workspace/r_schema.go#L321-L357
[resource-encoder]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/resource_encode.go#L64
[rule-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/definition.go#L997-L1025
[sensitive-flag]: https://developer.hashicorp.com/terraform/plugin/best-practices/sensitive-state#using-sensitive-flag-functionality
[wo-computed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet/r_schema.go#L232-L252
[wo-legacy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mysql/resources/mysql_flexible_server/r_schema.go#L325-L333
[wo-mode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mysql/resources/mysql_flexible_server/r_create.go#L52-L83
[wo-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/search/resources/search_service_datasource_blob/r_read.go#L59-L61
[wo-required]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/search/resources/search_service_datasource_blob/r_schema.go#L44-L57
[wo-returned-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/r_read.go#L88-L96
[wo-returned-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L51-L126

<!-- SCHEMA-PATTERNS-EOF -->
