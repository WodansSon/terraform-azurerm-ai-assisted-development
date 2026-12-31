# Validation, portal requirements and SDK enum selection

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-VALIDATION-EOF` as the final marker. Stop if either check fails.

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

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-003]: ../../rules/implementation/IMPL-SCHEMA-003.md#impl-schema-003
[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-012]: ../../rules/implementation/IMPL-SCHEMA-012.md#impl-schema-012
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-019]: ../../rules/implementation/IMPL-SCHEMA-019.md#impl-schema-019
[TEST-PATTERN-005]: ../../rules/testing/TEST-PATTERN-005.md#test-pattern-005
[TEST-WF-006]: ../../rules/testing/TEST-WF-006.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[impl-diff]: ./implementation-diff.md#impl-diff
[schema-capabilities]: ./schema-blocks.md#schema-capabilities
[schema-fields]: ./schema-patterns.md#schema-fields
[schema-none]: ./schema-defaults.md#schema-none
[schema-sku]: ./schema-sku.md#schema-sku

<!-- SCHEMA-VALIDATION-EOF -->
