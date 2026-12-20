---
applyTo: "internal/**/*.go"
description: Azure-specific implementation patterns for the Terraform AzureRM provider including PATCH operations, CustomizeDiff patterns, and Azure SDK integration patterns.
---

# Azure-Specific Implementation Patterns


This guide is a companion to the [implementation contract](./implementation-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `AZURE-PATTERNS-EOF` as the final marker. Stop if either check fails.

Use this guide for Azure-specific implementation patterns such as PATCH behavior, CustomizeDiff patterns, and Azure SDK integration heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


## PATCH Operations

<a name="azure-update-method"></a>

### Choosing the update method

Apply [IMPL-PATCH-002] to the operation and properties in the target API version. The [typed PUT example][impl-typed-crud] changes the retrieved object rather than constructing a replacement from configuration alone.

| Illustrative API behavior | Update decision |
| --- | --- |
| PUT and PATCH both support the changed fields | Use PUT. The existence of `UpdateThenPoll` does not make PUT a review concern. |
| PUT updates tags but ignores `mode`; only PATCH can set and reset `mode` | Apply changed tags by PUT and a changed `mode` by a separate PATCH. Explain the limitation above that request. Check a plan changing both fields. |
| Only PATCH is available, but removing an optional value needs JSON `null` and the client omits it | A comment cannot fix the missing clear operation. Establish a supported way to send the reset before claiming removal works. |

<a name="azure-patch"></a>

### PATCH Operation Pattern

Suppose an endpoint offers only PATCH for updates, retains an omitted policy and accepts `enabled: false` without a mode to disable it ([IMPL-PATCH-001]). This untyped Update fragment assumes an optional `TypeList` block with `MaxItems: 1` and a required string `mode`. The illustrative SDK uses optional pointers with `omitempty`.

```go
// This endpoint has no PUT for updates and retains an omitted policy.
if d.HasChange("policy") {
    blocks := d.Get("policy").([]any)
    policy := &serviceapi.Policy{Enabled: pointer.To(false)}
    if len(blocks) > 0 && blocks[0] != nil {
        block := blocks[0].(map[string]any)
        policy.Enabled = pointer.To(true)
        policy.Mode = pointer.To(block["mode"].(string))
    }
    patch.Policy = policy
}
```

| Planned change | Policy in the serialized request |
| --- | --- |
| Only an unrelated field changes | No `policy` key |
| Add or change the block with `mode = "active"` | `{"policy":{"enabled":true,"mode":"active"}}` |
| Remove the block | `{"policy":{"enabled":false}}` |

Check the generated client's HTTP method, JSON tags and any custom marshaler for the target API version. With standard JSON encoding, a `nil` pointer with `omitempty` omits the key rather than sending `null`. Inspect the removal request, refresh and plan again: the old policy should not reappear. Other endpoints may need a different clear value.

---

<a name="azure-diff"></a>

## CustomizeDiff Validation

### Standard CustomizeDiff Pattern

**IMPORTANT**: CustomizeDiff import requirements depend on the implementation approach and are covered comprehensively in the main implementation guide.

**For complete import patterns, detailed examples, and implementation guidance, see:** [Implementation Guide - CustomizeDiff Import Requirements][impl-diff-imports]

<a name="azure-diff-booleans"></a>

### Boolean Comparison Best Practices in CustomizeDiff

For two known booleans, `oldEnabled && !newEnabled` expresses a transition from true to false. A `ForceNewIfChange` predicate receives `ctx`, `old`, `new`, and `meta`, not a diff. It cannot check `NewValueKnown`, another field or configuration presence by itself. `ForceNewIf` passes the diff to its predicate. A [direct callback][impl-replacement] can also propagate errors from a lookup or `ForceNew` itself.

### Azure-Specific CustomizeDiff Use Cases

For a fixed set of SKU values, use schema validation. If a feature is only available with certain SKUs and the schema cannot express the relationship, a plan-time check can compare the two known values. Do not infer restrictions from a different API version or service.

<a name="azure-unknown-values"></a>

### Unknown `cty.Value` Traversal Pattern

Under [IMPL-SCHEMA-013], retrieving a `cty.Value` is different from reading its contents. An unknown list is not null, so `IsNull()` alone does not protect `LengthInt()`.

For a schema with a `conditions` list of objects, this is unsafe even if the root config object is known and non-null:

```go
conditions := rawConfig.GetAttr("conditions")
if conditions.IsNull() || conditions.LengthInt() == 0 {
    return nil
}
conditionBlock := conditions.AsValueSlice()[0].AsValueMap()
```

In this example each condition has a `match_values` list. A known list length does not prove that the first element is a known object, or that its attributes are known. This check validates only the first condition and only when its `match_values` is explicitly configured:

```go
raw := diff.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
	return nil
}
conditions := raw.GetAttr("conditions")
if !conditions.IsKnown() || conditions.IsNull() || conditions.LengthInt() == 0 {
	return nil
}
first := conditions.AsValueSlice()[0]
if !first.IsKnown() || first.IsNull() {
	return nil
}
matches := first.GetAttr("match_values")
if !matches.IsKnown() || matches.IsNull() {
	return nil
}
if matches.LengthInt() == 0 {
	return errors.New("`conditions.0.match_values` cannot be empty when configured")
}
return nil
```

Here the length of `match_values` can be known even if a string inside it is unknown. `matches.IsWhollyKnown()` would unnecessarily defer that length check. To compare the strings, check each one before `AsString()`; even a wholly known list can contain nulls.

**Choosing a lookup.** For a declared top-level boolean, `diff.GetRawConfigAt(cty.GetAttrPath("enabled"))` can return an unknown boolean without an error. Handle the diagnostics first, then check the boolean before `True()`. In contrast, a lookup of `conditions[0].match_values` can report an invalid path when `conditions` is unknown or empty, just as it can for a misspelled attribute. The stepwise example distinguishes these cases without suppressing diagnostics. A list index is not a set position; a map key uses an index step, not an object attribute.

### Zero Value Validation Pattern

The [typed and untyped callback example][impl-diff] shows why an explicit `false` can be invalid while omission is valid and an unknown expression cannot yet be judged. This applies to cross-field checks on configured inputs, not to every optional argument or every use of a Go zero value.

### Field Removal ForceNew Pattern

Under `IMPL-SCHEMA-020`, compare the [one-way feature][impl-replacement] with an [omitted computed argument][schema-optional-computed] that retains its prior value. Only the first removal plans a change that requires recreation. If a related field alone changes, check whether that transition requires replacement on the changed field. `diff.ForceNew(key)` fails on an unchanged key. `diff.SetNew` can only override a computed attribute and is not a prerequisite for replacement on an already changed key.

---

## Schema Flattening

### When to Apply Schema Flattening

For a new schema, consider a `MaxItems: 1` wrapper whose only meaningful input is a collection of rules (`IMPL-SCHEMA-011`). Suppose the service enables the policy exactly when at least one rule exists. If users can instead disable the policy while keeping its rules, `enabled` is an independent setting. Removing it would lose information.

<a name="azure-flatten-example"></a>

### Schema Flattening Example

**With the redundant wrapper** (illustrative HCL):

```hcl
resource "azurerm_example" "example" {
  name = "example"

  policy {
    enabled = true

    rule {
      name = "first"
    }

    rule {
      name = "second"
    }
  }
}
```

**With the same two rules exposed directly:**

```hcl
resource "azurerm_example" "example" {
  name = "example"

  policy_rule {
    name = "first"
  }

  policy_rule {
    name = "second"
  }
}
```

<a name="azure-flatten"></a>

### Implementation Pattern for Schema Flattening

For an existing schema, first assess [configuration and state compatibility][migration-matrix]. A simpler configuration is not a reason to remove a supported block in a minor release.

In a separate, real provider example, trace `log_scrubbing_rule` through the following steps:

- **Schema:** The [rule set][log-scrubbing-schema] has `MaxItems: 3` and validates `match_variable` against an SDK enum. Neither the limit nor the enum follows from flattening (`IMPL-SCHEMA-004`, `IMPL-SCHEMA-009`).
- **Update:** The [change check][log-scrubbing-update] converts the changed `*pluginsdk.Set` with `.List()`. For an empty set, the [expander][log-scrubbing-expander] builds a wrapper with `State` set to `Disabled`, not a boolean or an omitted wrapper.
- **Read:** The [flatten helper][log-scrubbing-flattener] returns no rules for a missing or disabled wrapper and includes only enabled entries otherwise. Verify that this mapping preserves the target service's user-configurable values before reusing it.

---

## "None" Value Pattern

### The "None" Value Pattern

Apply `IMPL-SCHEMA-008` in the [implementation contract](./implementation-compliance-contract.instructions.md). These typed fragments illustrate the [configurable string example][schema-none]. Here the request and response use `*string` and the service treats `None` as omission. For independent child settings, see the [composite example][schema-none-conversion].

**Modern Approach (Preferred):**
```go
// Schema excludes the "None" value - users omit the field instead
"shutdown_on_idle": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    ValidateFunc: validation.StringInSlice([]string{
        string(azureapi.ShutdownOnIdleModeUserAbsence),
        string(azureapi.ShutdownOnIdleModeLowUsage),
        // Note: "None" value exists but is handled in Create/Update and Read functions
        // NOT exposed in validation
    }, false),
},
```

**Typed Resource Implementation:**
```go
func (r ServiceResource) Create() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 30 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            var model ServiceNameModel
            if err := metadata.Decode(&model); err != nil {
                return fmt.Errorf("decoding: %+v", err)
            }

            // Default to "None" if user did not specify a value
            properties := azureapi.ServiceProperties{
                ShutdownOnIdle: pointer.To(string(azureapi.ShutdownOnIdleModeNone)),
            }
            if model.ShutdownOnIdle != "" {
                properties.ShutdownOnIdle = pointer.To(model.ShutdownOnIdle)
            }

            // ...continue with resource creation
            return nil
        },
    }
}

func (r ServiceResource) Read() sdk.ResourceFunc {
    return sdk.ResourceFunc{
        Timeout: 5 * time.Minute,
        Func: func(ctx context.Context, metadata sdk.ResourceMetaData) error {
            // ...retrieve resource from Azure

            model := ServiceModel{}

            // Only set value in state if it is not "None"
            if props.ShutdownOnIdle != nil && *props.ShutdownOnIdle != string(azureapi.ShutdownOnIdleModeNone) {
                model.ShutdownOnIdle = *props.ShutdownOnIdle
            }
            // If Azure returns "None", field remains empty in Terraform state

            return metadata.Encode(&model)
        },
    }
}
```

---

## Security Patterns

### Credential and Secret Management

**Never Log Sensitive Information:**
```go
// GOOD - Report the condition without the credential value
if credentialNearExpiry {
    metadata.Logger.Warn("the configured credential is nearing expiry")
}

// FORBIDDEN - Sensitive data in logs
log.Printf("[DEBUG] Connection string: %s", connectionString) // Never log connection strings
metadata.Logger.Warnf("Client secret: %s", clientSecret)      // Never log secrets
log.Printf("[DEBUG] SAS token: %s", sasToken)                 // Never log tokens
```

For acceptance tests, distinguish [global settings from optional test prerequisites][security-environment]. The runner supplies the global check; individual resources do not need a second credential validator.

<a name="azure-validation"></a>

### Input Validation and Sanitization

Use the service's existing validator when it matches the argument ([IMPL-SCHEMA-003] and `IMPL-SCHEMA-005`). For example, the [storage account name validator][storage-name-validator] accepts 3 to 24 lowercase ASCII letters or digits. Its [boundary tests][storage-name-tests] accept `abc` and reject `ab` and `ABC`.

In that service's schema, use `ValidateFunc: validate.StorageAccountName`. This checks syntax, not name availability. Do not generalize the limits to other services or invent a reserved-name list.

---

## State Management with d.GetRawConfig()

<a name="azure-raw-config"></a>

### When to Use `d.GetRawConfig()` vs `d.Get()`

Under [IMPL-SCHEMA-001], distinguish the effective value from configuration presence. Compare the [typed Create examples][impl-create-presence] with the untyped example below. The [experimental metadata wrappers][raw-config-wrappers] are not for general contributor use. For plan-time checks in either model, use the [diff callback example][impl-diff] instead.

**Example: configuring a value at Create**

Suppose a service applies its own timeout when the property is absent but accepts an explicit zero. In the [untyped Create][impl-untyped-resource], with a known configuration object and known top-level argument:

```go
if !pluginsdk.IsExplicitlyNullInConfig(d, "timeout_seconds") {
    parameters.TimeoutSeconds = pointer.To(int64(d.Get("timeout_seconds").(int)))
}
```

**Potentially unknown input.** The helper only checks nullness. If knownness is not established, or the checkout lacks the helper, use this alternative for the same declared argument:

```go
raw := d.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
    return errors.New("reading configuration for `timeout_seconds`: configuration unavailable")
}
timeout := raw.GetAttr("timeout_seconds")
if !timeout.IsKnown() {
    return errors.New("reading `timeout_seconds`: value unknown during create")
}
if !timeout.IsNull() {
    parameters.TimeoutSeconds = pointer.To(int64(d.Get("timeout_seconds").(int)))
}
```

For a `*int64` field with `omitempty`, a null argument leaves the pointer nil; an explicit zero sends `0`. Omitting a property at Create does not prove that omitting it during Update restores its default. Check the [update method and clearing behavior][azure-update-method] independently.

**Nested input.** A dotted string such as `settings.0.retry_limit` is not a top-level key. Suppose `settings` is an optional `TypeList` with `MaxItems: 1` and `retry_limit` is an optional integer. In typed Create, after decoding, check the raw path for presence and take the value from the corresponding model element:

```go
raw := metadata.ResourceData.GetRawConfig()
if !raw.IsKnown() || raw.IsNull() {
	return errors.New("reading `settings`: configuration unavailable")
}
settings := raw.GetAttr("settings")
if !settings.IsKnown() {
	return errors.New("reading `settings`: value unknown during create")
}
if !settings.IsNull() && settings.LengthInt() > 0 {
	block := settings.Index(cty.NumberIntVal(0))
	if !block.IsKnown() || block.IsNull() {
		return errors.New("reading `settings.0`: block unavailable")
	}
	limit := block.GetAttr("retry_limit")
	if !limit.IsKnown() {
		return errors.New("reading `settings.0.retry_limit`: value unknown during create")
	}
	if !limit.IsNull() {
		if len(model.Settings) == 0 {
			return errors.New("decoding `settings`: configured block missing")
		}
		properties.RetryLimit = pointer.To(model.Settings[0].RetryLimit)
	}
}
```

---

## Progressive Code Simplification

### When Complex Logic Needs Simplification

When implementing Azure resource expand/flatten functions, especially for PATCH operations, complex conditional logic can often be simplified through strategic refactoring.

**Example: build a replacement policy after a policy change**

Here the provider owns both features, the API requires both in a changed policy, and a removed feature needs an explicit disable. As in the [PATCH example][azure-patch], an unrelated update does not call this helper.
```go
func ExpandPolicy(input []interface{}) *azuretype.Policy {
    // Define complete result with all features disabled by default
    result := &azuretype.Policy{
        FeatureA: &azuretype.FeatureA{
            Enabled: pointer.To(false),                        // Disabled by default
            RequiredField: pointer.To(azuretype.DefaultValue), // Required even when disabled
        },
        FeatureB: &azuretype.FeatureB{
            Enabled: pointer.To(false), // Disabled by default
        },
    }

    // If no input, return everything disabled
    if len(input) == 0 || input[0] == nil {
        return result
    }

    raw := input[0].(map[string]interface{})

    // Simple field flipping logic - enable only what's configured
    if featureARaw, exists := raw["feature_a"]; exists {
        featureAList := featureARaw.([]interface{})
        if len(featureAList) > 0 && featureAList[0] != nil {
            // Enable the feature and apply user configuration
            result.FeatureA.Enabled = pointer.To(true)
            // Apply other configuration...
        }
    }

    if featureBEnabled, exists := raw["feature_b_enabled"]; exists {
        result.FeatureB.Enabled = pointer.To(featureBEnabled.(bool))
    }

    return result
}
```

**Key Simplification Principles:**
1. **Define end state first** - Create complete structure with desired defaults
2. **Use simple field flipping** - Change only what needs to change based on input
3. **Eliminate conditional returns** - Single return path reduces complexity
4. **Extract common patterns** - Use variables for repeated structures
5. **Start with working code** - Simplify incrementally, don't rewrite from scratch

## Related Specialized Guidance (On-Demand)

### **Schema & Structure**
- **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Azure schema design, validation patterns

### **Quality & Evolution**
- **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Code quality standards
- **Migration Guide**: [migration-guide.instructions.md](./migration-guide.instructions.md) - Azure API evolution patterns

---

[IMPL-PATCH-001]: ./implementation-compliance-contract.instructions.md#impl-patch-001
[IMPL-PATCH-002]: ./implementation-compliance-contract.instructions.md#impl-patch-002
[IMPL-SCHEMA-001]: ./implementation-compliance-contract.instructions.md#impl-schema-001
[IMPL-SCHEMA-003]: ./implementation-compliance-contract.instructions.md#impl-schema-003
[IMPL-SCHEMA-013]: ./implementation-compliance-contract.instructions.md#impl-schema-013

[azure-patch]: #azure-patch
[azure-update-method]: #azure-update-method
[impl-create-presence]: ./implementation-guide.instructions.md#impl-create-presence
[impl-diff]: ./implementation-guide.instructions.md#impl-diff
[impl-diff-imports]: ./implementation-guide.instructions.md#impl-diff-imports
[impl-replacement]: ./implementation-guide.instructions.md#impl-replacement
[impl-typed-crud]: ./implementation-guide.instructions.md#impl-typed-crud
[impl-untyped-resource]: ./implementation-guide.instructions.md#impl-untyped-resource
[migration-matrix]: ./migration-guide.instructions.md#migration-matrix
[schema-none]: ./schema-patterns.instructions.md#schema-none
[schema-none-conversion]: ./schema-patterns.instructions.md#schema-none-conversion
[schema-optional-computed]: ./schema-patterns.instructions.md#schema-optional-computed
[security-environment]: ./security-compliance.instructions.md#security-environment

[log-scrubbing-expander]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_create.go
[log-scrubbing-flattener]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_read.go
[log-scrubbing-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_schema.go
[log-scrubbing-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/cdn/resources/cdn_frontdoor_profile/r_update.go
[raw-config-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/sdk/raw_config.go
[storage-name-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/storage/validate/storage_account_name_test.go
[storage-name-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/storage/validate/storage_account_name.go

<!-- AZURE-PATTERNS-EOF -->
