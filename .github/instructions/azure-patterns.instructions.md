---
applyTo: "internal/**/*.go"
description: Azure-specific implementation patterns for the Terraform AzureRM provider including PATCH operations, CustomizeDiff patterns, and Azure SDK integration patterns.
---

# Azure-Specific Implementation Patterns


This file is a companion guide. Implementation compliance rules are defined by the implementation compliance contract:

- `.github/instructions/implementation-compliance-contract.instructions.md` (see `Canonical sources of truth (precedence)`).

Use this guide for Azure-specific implementation patterns such as PATCH behavior, CustomizeDiff patterns, and Azure SDK integration heuristics.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


<a id="🔄-patch-operations"></a>

## 🔄 PATCH Operations

### Critical PATCH Behavior Understanding

**Azure Resource Manager PATCH Operations:**
Many Azure services use PATCH operations for resource updates, which have fundamentally different behavior from PUT operations:

- **PATCH preserves existing values** when fields are omitted from the request
- **PUT replaces the entire resource** with the provided configuration
- **Azure SDK nil filtering** removes `nil` values before sending requests to Azure
- **Residual state persistence** means previously enabled features remain active unless explicitly disabled

### PATCH Operation Pattern

```go
func ExpandPolicy(input []interface{}) *azuretype.Policy {
    // PATCH Operations Requirement: Always return a complete structure
    // with explicit enabled=false for disabled features to clear residual state

    // Define complete structure with all features disabled by default
    result := &azuretype.Policy{
        AutomaticFeature: &azuretype.AutomaticFeature{
            Enabled: pointer.To(false), // Explicit disable for PATCH
            // Include all required fields even when disabled
            RequiredSetting: pointer.To(azuretype.DefaultValue),
        },
        OptionalFeature: &azuretype.OptionalFeature{
            Enabled: pointer.To(false), // Explicit disable for PATCH
        },
    }

    // If no configuration, return everything disabled (clears residual state)
    if len(input) == 0 || input[0] == nil {
        return result
    }

    raw := input[0].(map[string]interface{})

    // Enable only explicitly configured features
    if automaticRaw, exists := raw["automatic_feature"]; exists {
        automaticList := automaticRaw.([]interface{})
        if len(automaticList) > 0 && automaticList[0] != nil {
            // Enable the feature and apply user configuration
            result.AutomaticFeature.Enabled = pointer.To(true)

            automatic := automaticList[0].(map[string]interface{})
            if setting := automatic["required_setting"].(string); setting != "" {
                result.AutomaticFeature.RequiredSetting = pointer.To(azuretype.Setting(setting))
            }
        }
        // If exists but empty block, feature remains disabled
    }
    // If not exists, feature remains disabled

    return result
}
```

### Documentation Requirements for PATCH Operations

```go
// PATCH Behavior Note: Azure VMSS uses PATCH operations which preserve existing values
// when fields are omitted. This means previously enabled policies will remain active
// unless explicitly disabled with enabled=false. Sending nil values gets filtered out
// by the Azure SDK, so Azure never receives disable commands. We must explicitly
// send enabled=false for all policies that should be disabled.
```

---

## CustomizeDiff Validation

### Standard CustomizeDiff Pattern

**IMPORTANT**: CustomizeDiff import requirements depend on the implementation approach and are covered comprehensively in the main implementation guide.

**For complete import patterns, detailed examples, and implementation guidance, see:** [Implementation Guide - CustomizeDiff Import Requirements](./implementation-guide.instructions.md#customizediff-import-requirements)
### Boolean Comparison Best Practices in CustomizeDiff

For two known booleans, `oldEnabled && !newEnabled` expresses a transition from true to false. A `ForceNewIfChange` predicate receives `ctx`, `old`, `new`, and `meta`, not a diff. If replacement depends on whether the user explicitly configured the new value, use a callback that receives `*pluginsdk.ResourceDiff`; old and new booleans alone cannot answer that question.

### Azure-Specific CustomizeDiff Use Cases

Azure resources have unique validation requirements that CustomizeDiff functions must enforce:

- **SKU validation**: Ensure Azure SKU combinations are valid
- **Location constraints**: Validate region-specific feature availability
- **Resource dependencies**: Check Azure resource prerequisite relationships
- **API version compatibility**: Ensure feature combinations match Azure API versions
- **Performance tier validation**: Validate Azure performance tier constraints
- **Field conditional validation**: Validate field combinations based on Azure API constraints

For the authoritative `CustomizeDiff` requirement on `GetRawConfig()`, configured-versus-unknown values, raw `cty.Value` shape inspection, and enum helper boundaries, see `IMPL-SCHEMA-013` in `.github/instructions/implementation-compliance-contract.instructions.md`.

### Unknown `cty.Value` Traversal Pattern

When `CustomizeDiff` reads nested raw config from `GetRawConfig()`, guard shape-inspection methods with `IsKnown()` first. Unknown plan values are common during planning, and calling `LengthInt()`, `AsValueSlice()`, or `AsValueMap()` on an unknown value can panic instead of deferring validation cleanly.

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
	return fmt.Errorf("`conditions.0.match_values` cannot be empty when configured")
}
return nil
```

### Zero Value Validation Pattern

The [typed and untyped callback example](./implementation-guide.instructions.md#customizediff-validation-patterns) shows why an explicit `false` can be invalid while omission is valid and an unknown expression cannot yet be judged. This applies to cross-field checks on configured inputs, not to every optional argument or every use of a Go zero value.

### Field Removal ForceNew Pattern

For an existing resource, omission only warrants replacement if the previous state, planned change and service behavior establish an irreversible transition. An unknown configuration is not evidence that a feature was removed. Evaluate each affected field rather than returning after the first successful check. `diff.ForceNew(key)` requires a change on the key; `diff.SetNew` can only override a computed attribute and is not a prerequisite for replacement on an already changed key.

---

<a id="🎯-schema-flattening"></a>

## 🎯 Schema Flattening

### When to Apply Schema Flattening

Schema flattening should be considered when Azure APIs contain unnecessary wrapper structures that don't provide value to Terraform users:

- **Single-purpose wrappers**: Remove intermediate blocks that only contain a single array or enable flag
- **Azure API convenience structures**: Eliminate wrapper objects that exist purely for API organization
- **User experience improvement**: Flatten when it simplifies configuration without losing functionality
- **Logical grouping preservation**: Maintain nested structures when they provide logical organization

### Schema Flattening Example

**Before Flattening (Complex Structure):**
```go
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
    name = "example"

    {{WRAPPER_BLOCK_NAME}} {
    enabled = true

        {{NESTED_BLOCK_NAME}} {
            {{FIELD_NAME}} = "{{ENUM_VALUE}}"
    }
  }
}
```

**After Flattening (Simplified Structure):**
```go
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  name = "example"

    {{FLATTENED_BLOCK_NAME}} {
        {{FIELD_NAME}} = "{{ENUM_VALUE}}"
  }
}
```

### Implementation Pattern for Schema Flattening

```go
// Schema definition - direct access to the meaningful configuration
"{{FLATTENED_BLOCK_NAME}}": {
    Type:     pluginsdk.TypeSet,
    MaxItems: 3,
    Optional: true,
    Elem: &pluginsdk.Resource{
        Schema: map[string]*pluginsdk.Schema{
            "{{FIELD_NAME}}": {
                Type:     pluginsdk.TypeString,
                Required: true,
                ValidateFunc: validation.StringInSlice(
                    {{SDK_PACKAGE}}.PossibleValuesFor{{POSSIBLE_VALUES_FUNCTION}}(),
                    false),
            },
        },
    },
},

// Expand function - handle the wrapper structure internally
func expand{{RESOURCE_NAME}}{{WRAPPER_TYPE}}(input []interface{}) *{{SDK_PACKAGE}}.{{WRAPPER_TYPE}} {
    if len(input) == 0 {
        // When no rules configured, set to disabled (following "None" pattern)
        return &{{SDK_PACKAGE}}.{{WRAPPER_TYPE}}{
            State:          pointer.To({{SDK_PACKAGE}}.{{DISABLED_STATE}}),
            ScrubbingRules: nil,
        }
    }

    // When rules are present, always enable the feature
    return &{{SDK_PACKAGE}}.{{WRAPPER_TYPE}}{
        State:          pointer.To({{SDK_PACKAGE}}.{{ENABLED_STATE}}),
        ScrubbingRules: expand{{NESTED_BLOCK_NAME}}(input),
    }
}

// Flatten function - hide wrapper complexity from users
func flatten{{RESOURCE_NAME}}{{WRAPPER_TYPE}}(input *{{SDK_PACKAGE}}.{{WRAPPER_TYPE}}) []interface{} {
    if input == nil || pointer.From(input.State) == {{SDK_PACKAGE}}.{{DISABLED_STATE}} {
        // When disabled, return empty list (following "None" pattern)
        return make([]interface{}, 0)
    }

    // Return only the meaningful rules, hiding the wrapper
    return flatten{{NESTED_BLOCK_NAME}}(input.ScrubbingRules)
}
```
---

<a id="🚫-none-value-pattern"></a>

## 🚫 "None" Value Pattern

### The "None" Value Pattern

For the authoritative omission-based `None`/`Off`/`Default` requirement, see `IMPL-SCHEMA-008` in `.github/instructions/implementation-compliance-contract.instructions.md`.

Many Azure APIs accept values like None, Off, or Default as default values. The provider is moving away from exposing these values directly to users, instead leveraging Terraform's native null handling by allowing fields to be omitted.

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

<a id="🔐-security-patterns"></a>

## 🔐 Security Patterns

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

**Secure Environment Variable Handling:**
```go
func validateTestCredentials() error {
    requiredVars := []string{
        "ARM_SUBSCRIPTION_ID",
        "ARM_CLIENT_ID",
        "ARM_CLIENT_SECRET",
        "ARM_TENANT_ID",
    }

    for _, envVar := range requiredVars {
        if value := os.Getenv(envVar); value == "" {
            return fmt.Errorf("required environment variable %s is not set", envVar)
        }
    }
    return nil
}
```

### Input Validation and Sanitization

**Prevent Injection Attacks:**
```go
func ValidateAzureResourceName(v interface{}, k string) (warnings []string, errors []error) {
    value := v.(string)

    // Validate length
    if len(value) < 1 || len(value) > 64 {
        errors = append(errors, fmt.Errorf("property %s must be between 1 and 64 characters, got %d", k, len(value)))
        return warnings, errors
    }

    // Validate allowed characters only (prevent injection)
    allowedPattern := regexp.MustCompile(`^[a-zA-Z0-9-_]+$`)
    if !allowedPattern.MatchString(value) {
        errors = append(errors, fmt.Errorf("property %s can only contain alphanumeric characters, hyphens, and underscores", k))
        return warnings, errors
    }

    // Azure Storage Account specific reserved names
    reservedNames := []string{"admin", "root", "system", "default"}
    for _, reserved := range reservedNames {
        if strings.EqualFold(value, reserved) {
            errors = append(errors, fmt.Errorf("property `%s` cannot use reserved name `%s`", k, reserved))
            return warnings, errors
        }
    }

    return warnings, errors
}
```
---

<a id="🔄-state-management-with-dgetrawconfig"></a>

## 🔄 State Management with d.GetRawConfig()

### When to Use `d.GetRawConfig()` vs `d.Get()`

The following examples use `*pluginsdk.ResourceData` during untyped CRUD. For plan-time checks in either model use the [diff callback example](./implementation-guide.instructions.md#customizediff-validation-patterns) instead.

`d.GetRawConfig()` should be used in specific scenarios where you need to distinguish between user-configured values and computed/default values.

**Appropriate Use Cases:**
```go
// 1. Detecting if a user explicitly set a value vs using a default
func resourceServiceNameUpdate(ctx context.Context, d *pluginsdk.ResourceData, meta interface{}) error {
    client := meta.(*clients.Client).ServiceName.ResourceClient

    id, err := parse.ServiceNameID(d.Id())
    if err != nil {
        return err
    }

    parameters := serviceapi.UpdateParameters{
        Name: d.Get("name").(string),
    }

    // Check if user explicitly configured the setting
    if raw := d.GetRawConfig().GetAttr("timeout_seconds"); !raw.IsNull() {
        // User explicitly set this value, use it
        timeoutValue := d.Get("timeout_seconds").(int)
        parameters.TimeoutSeconds = &timeoutValue
    }
    // If raw is null, don't send timeout_seconds parameter to Azure API
    // This allows Azure to use its service default

    if err := client.UpdateThenPoll(ctx, *id, parameters); err != nil {
        return fmt.Errorf("updating %s: %+v", *id, err)
    }

    return nil
}

// 2. Handling optional complex blocks that should be omitted when not configured
func resourceServiceNameCreate(ctx context.Context, d *pluginsdk.ResourceData, meta interface{}) error {
    // ... standard setup code

    parameters := serviceapi.CreateParameters{
        Name:     name,
        Location: location,
    }

    // Only include advanced_config if user explicitly configured it
    if raw := d.GetRawConfig().GetAttr("advanced_config"); !raw.IsNull() {
        parameters.AdvancedConfig = pointer.To(expandAdvancedConfig(d.Get("advanced_config").([]interface{})))
    }
    // If raw is null, don't include AdvancedConfig in API call

    // ... continue with resource creation
}
```

---

<a id="🏗️-progressive-code-simplification"></a>

## 🏗️ Progressive Code Simplification

### When Complex Logic Needs Simplification

When implementing Azure resource expand/flatten functions, especially for PATCH operations, complex conditional logic can often be simplified through strategic refactoring.

**Step 2: Define Complete Disabled Structure (Recommended)**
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

## 📚 Related Specialized Guidance (On-Demand)

### **Schema & Structure**
- 📐 **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Azure schema design, validation patterns

### **Quality & Evolution**
- 📋 **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Code quality standards
- 🔄 **Migration Guide**: [migration-guide.instructions.md](./migration-guide.instructions.md) - Azure API evolution patterns

---
