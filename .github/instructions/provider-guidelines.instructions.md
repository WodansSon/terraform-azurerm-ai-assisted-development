---
applyTo: "internal/**/*.go"
description: Azure-specific guidelines for Go files in the Terraform Azure Provider repository. It includes best practices for Azure Resource Manager integration, Terraform provider patterns, and resource implementation.
---

# 🏢 Provider Guidelines


This file is a companion guide. Implementation compliance rules are defined by the implementation compliance contract:

- `.github/instructions/implementation-compliance-contract.instructions.md` (see `Canonical sources of truth (precedence)`).

Use this guide for provider-wide AzureRM implementation heuristics and ARM integration patterns.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


<a id="☁️-azure-resource-manager-arm-integration"></a>

## ☁️ Azure Resource Manager (ARM) Integration
- Use the HashiCorp Go Azure SDK as the primary SDK for Azure integrations
- Implement proper error handling for Azure API responses
- Use appropriate polling for long-running operations (LROs)
- Implement proper retry logic with exponential backoff
- Handle Azure API rate limits and throttling gracefully
- Use managed identity authentication when possible
- Always validate resource IDs using the proper parsing utilities

### Implementation Approach Guidelines

**Typed Resource Implementation (Preferred):**
- Use type-safe model structures with `tfschema` tags for Azure resource properties
- Leverage `metadata.Client` for Azure SDK client access and structured logging
- Implement proper resource ID validation with Azure-specific parsing utilities
- Use `metadata.Decode()` and `metadata.Encode()` for state management
- See the [typed Create example](./implementation-guide.instructions.md#typed-crud-operations-pattern) for import conflict detection; `metadata.MarkAsGone()` handles a missing managed object during Read

**UnTyped Resource Implementation (Maintenance Only):**
- Use direct schema manipulation with proper Azure resource validation
- Implement Azure API client initialization through `clients.Client`
- Handle Azure resource state using `d.Set()` and `d.Get()` patterns
- See the [untyped Create example](./implementation-guide.instructions.md#untyped-resource-structure-pattern) for the corresponding import check
- Implement Azure resource cleanup with proper error handling

**Common Azure Requirements (Both Approaches):**
- Follow the standard CRUD lifecycle: Create, Read, Update, Delete
- Implement proper state management and drift detection for Azure resources
- Use `ForceNew` for Azure properties that require resource recreation
- Implement proper timeout configurations for Azure long-running operations
- Use appropriate validation functions for Azure resource properties
- Handle nested Azure resource configurations properly using `TypeSet`, `TypeList`, and `TypeMap`

---

<a id="⚙️-customizediff-implementation-for-azure-resources"></a>

## ⚙️ CustomizeDiff Implementation for Azure Resources

### Standard CustomizeDiff Pattern

Use the [worked example for typed and untyped resources](./implementation-guide.instructions.md#customizediff-validation-patterns) when a cross-field check depends on the configured values. Confirm the constraint against the target service rather than assuming a dependency from a SKU or region name.

### Azure-Specific CustomizeDiff Use Cases
- **SKU validation**: Ensure Azure SKU combinations are valid
- **Location constraints**: Validate region-specific feature availability
- **Resource dependencies**: Check Azure resource prerequisite relationships
- **API version compatibility**: Ensure feature combinations match Azure API versions
- **Performance tier validation**: Validate Azure performance tier constraints
- **Field conditional validation**: Validate field combinations based on Azure API constraints

### Boolean Comparison Best Practices in CustomizeDiff

See [Boolean Comparison Best Practices in CustomizeDiff](./azure-patterns.instructions.md#boolean-comparison-best-practices-in-customizediff) for the distinction between an old/new boolean predicate and a callback that can inspect the configuration.

- `CustomizeDiff` validations should be thoroughly tested with acceptance tests to ensure they work correctly:
- Test invalid configurations that should trigger validation errors
- Test valid configurations that should pass validation
- Test edge cases and boundary conditions
- Use `ExpectError: regexp.MustCompile()` to verify specific error messages
- Test all possible combinations of field values that trigger different validation paths

For comprehensive `CustomizeDiff` testing examples, see [`testing-guidelines.instructions.md`](./testing-guidelines.instructions.md).

---

<a id="📐-azure-schema-design-and-flattening-guidelines"></a>

## 📐 Azure Schema Design and Flattening Guidelines

### Schema Flattening for Improved User Experience

**When to Apply Schema Flattening:**
Schema flattening should be considered when Azure APIs contain unnecessary wrapper structures that don't provide value to Terraform users. The goal is to create intuitive, user-friendly schemas that reflect the logical structure of the Azure resource configuration.

**Flattening Decision Criteria:**
- **Single-purpose wrappers**: Remove intermediate blocks that only contain a single array or enable flag
- **Azure API convenience structures**: Eliminate wrapper objects that exist purely for API organization
- **User experience improvement**: Flatten when it simplifies configuration without losing functionality
- **Logical grouping preservation**: Maintain nested structures when they provide logical organization

**Example: Wrapper Flattening For A Resource-Specific Nested Block**

**Before Flattening (Complex Structure):**
```go
# Complex nested structure with unnecessary wrapper
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  name = "example"

    {{WRAPPER_BLOCK_NAME}} {
    enabled = true

        {{NESTED_BLOCK_NAME}} {
            {{FIELD_NAME}} = "{{ENUM_VALUE}}"
    }

        {{NESTED_BLOCK_NAME}} {
            {{FIELD_NAME}} = "{{SECOND_ENUM_VALUE}}"
    }
  }
}
```

**After Flattening (Simplified Structure):**
```go
# Flattened structure - direct access to scrubbing rules
resource "azurerm_{{RESOURCE_SLUG}}" "example" {
  name = "example"

    {{FLATTENED_BLOCK_NAME}} {
        {{FIELD_NAME}} = "{{ENUM_VALUE}}"
  }

    {{FLATTENED_BLOCK_NAME}} {
        {{FIELD_NAME}} = "{{SECOND_ENUM_VALUE}}"
  }
}
```

**Implementation Pattern for Schema Flattening:**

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
        policyDisabled := {{SDK_PACKAGE}}.{{DISABLED_STATE}}
        return &{{SDK_PACKAGE}}.{{WRAPPER_TYPE}}{
            State:          &policyDisabled,
            ScrubbingRules: nil,
        }
    }

    // When rules are present, always enable the feature
    policyEnabled := {{SDK_PACKAGE}}.{{ENABLED_STATE}}
    scrubbingRules := expand{{NESTED_BLOCK_NAME}}(input)

    return &{{SDK_PACKAGE}}.{{WRAPPER_TYPE}}{
        State:          &policyEnabled,
        ScrubbingRules: scrubbingRules,
    }
}

// Flatten function - hide wrapper complexity from users
func flatten{{RESOURCE_NAME}}{{WRAPPER_TYPE}}(input *{{SDK_PACKAGE}}.{{WRAPPER_TYPE}}) []interface{} {
    if input == nil || pointer.From(input.State) == {{SDK_PACKAGE}}.{{DISABLED_STATE}} {
        // When disabled, return empty list (following "None" pattern)
        return make([]interface{}, 0)
    }

    // Return only the meaningful rules, hiding the wrapper
    return flattenScrubbingRules(input.ScrubbingRules)
}
```

**Schema Flattening Best Practices:**
- **Preserve Azure API contract**: Handle wrapper structures in expand/flatten functions
- **Follow "None" pattern**: Use empty arrays/blocks to represent disabled features
- **Maintain backward compatibility**: Ensure flattening doesn't break existing configurations
- **Document the simplification**: Clearly explain the flattened structure in documentation
- **Test thoroughly**: Verify that all Azure API combinations work correctly
- **Consider feature flags**: Use provider features for gradual rollout if needed

**Anti-Patterns to Avoid:**
- **Over-flattening**: Don't remove meaningful logical groupings
- **Breaking changes**: Avoid flattening that would break existing user configurations
- **Lost context**: Ensure flattening doesn't lose important Azure resource context
- **Validation complexity**: Don't flatten if it makes validation significantly more complex

**When NOT to Flatten:**
- **Complex validation dependencies**: When nested structure enables clearer validation rules
- **Multiple configuration modes**: When wrapper provides distinct configuration patterns
- **Azure service evolution**: When Azure might add more properties to the wrapper
- **Breaking change risk**: When existing users would be significantly impacted

---

<a id="✅-azure-api-value-validation"></a>

## ✅ Azure API Value Validation

### Valid Value Documentation Standards
- **Azure SDK Alignment**: Always verify valid values against Azure SDK enum constants before documenting
- **API Documentation Cross-Reference**: Check Azure REST API documentation to confirm supported values
- **Service-Specific Validation**: Different Azure services may support different subsets of common values
- **Version-Specific Features**: Ensure documented values are available in the API version being used

### Implementation Requirements
- **Schema Validation**: Only include actually supported values in schema validation functions
- **Documentation Accuracy**: Documentation must only show values that work with the specific Azure service
- **Test Configuration**: Test configurations must use only valid Azure service values
- **Error Messages**: Validation errors should reference only valid values for the specific service

Example of proper Azure value validation:
```go
// PREFERRED - Use Azure SDK PossibleValues function when available
"match_variable": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice(
        profiles.PossibleValuesForScrubbingRuleEntryMatchVariable(),
        false,
    ),
},

// ONLY when SDK doesn't expose PossibleValues function - Manual validation
"custom_field": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice([]string{
        // Only include values from Azure SDK constants that work with this specific service
        string(azureapi.CustomFieldValueOptionA),
        string(azureapi.CustomFieldValueOptionB),
    }, false),
},
```

**AVOID - Including values from other services:**
```go
// Don't include SDK constants from unrelated Azure services
"match_variable": {
    Type:     pluginsdk.TypeString,
    Required: true,
    ValidateFunc: validation.StringInSlice([]string{
        string(profiles.ScrubbingRuleEntryMatchVariableQueryStringArgNames), // Correct for this service
        string(compute.VirtualMachineEvictionPolicyDeallocate),              // Wrong - from different service
    }, false),
},
```

## 📚 Related Implementation Guidance (On-Demand)

### **Schema & Testing**
- 📐 **Schema Patterns**: [schema-patterns.instructions.md](./schema-patterns.instructions.md) - Azure schema design, validation, and breaking change patterns (includes SixPointOh usage)

### **Quality & Evolution**
- 📋 **Code Clarity**: [code-clarity-enforcement.instructions.md](./code-clarity-enforcement.instructions.md) - Code quality standards
- 🔄 **Migration Guide**: [migration-guide.instructions.md](./migration-guide.instructions.md) - Provider evolution patterns
- 🔄 **API Evolution**: [api-evolution-patterns.instructions.md](./api-evolution-patterns.instructions.md) - Azure API versioning

### **Specialized Areas**
- 🔐 **Security**: [security-compliance.instructions.md](./security-compliance.instructions.md) - Azure security patterns
- ⚡ **Performance**: [performance-optimization.instructions.md](./performance-optimization.instructions.md) - Azure provider optimization

---
