# Provider Guidelines


This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `PROVIDER-GUIDELINES-EOF` as the final marker. Stop if either check fails.

Use this guide for provider-wide AzureRM implementation heuristics and ARM integration patterns.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.


## Azure Resource Manager (ARM) Integration
- Use the HashiCorp Go Azure SDK as the primary SDK for Azure integrations
- Implement proper error handling for Azure API responses
- Use appropriate polling for long-running operations (LROs)
- Implement proper retry logic with exponential backoff
- Handle Azure API rate limits and throttling gracefully
- Use managed identity authentication when possible
- Always validate resource IDs using the proper parsing utilities

<a name="provider-approaches"></a>

### Implementation Approach Guidelines

Use [IMPL-WF-001] for new ordinary resources and data sources. For maintenance and migrations, identify the [registered implementation][impl-model] separately from the package layout.

**AzureRM Typed SDK:**
- Use type-safe model structures with `tfschema` tags for Azure resource properties
- Leverage `metadata.Client` for Azure SDK client access and structured logging
- Implement proper resource ID validation with Azure-specific parsing utilities
- Use `metadata.Decode()` and `metadata.Encode()` for model fields. For [mixed state writes][impl-state-writes], check the final value under [IMPL-WF-001C].
- See the [typed Create example][impl-typed-crud] for import conflict detection; `metadata.MarkAsGone()` handles a missing managed object during Read

**Untyped Implementation (Maintenance Only):**
- Use direct schema manipulation with proper Azure resource validation
- Use the [configured service client][impl-untyped-clients] under [IMPL-WF-006A]
- Handle Azure resource state using `d.Set()` and `d.Get()` patterns
- See the [untyped Create example][impl-untyped-resource] for the corresponding import check
- Implement Azure resource cleanup with proper error handling

**Common Azure Requirements (Both Approaches):**
- Follow the operations for the registered kind under [IMPL-WF-001A]: data sources implement Read; managed resources implement Create, Read, Delete and, when supported, Update
- Implement proper state management and drift detection for Azure resources
- Distinguish [conditional replacement][impl-replacement] from invalid combinations and in-place updates under [IMPL-SCHEMA-020]
- Implement proper timeout configurations for Azure long-running operations
- Use appropriate validation functions for Azure resource properties
- Handle nested Azure resource configurations properly using `TypeSet`, `TypeList`, and `TypeMap`

---

## CustomizeDiff Implementation for Azure Resources

### Standard CustomizeDiff Pattern

Use the [worked example for typed and untyped resources][impl-diff] when a cross-field check depends on the configured values. Confirm the constraint against the target service rather than assuming a dependency from a SKU or region name.

### Azure-Specific CustomizeDiff Use Cases
- **SKU validation**: Ensure Azure SKU combinations are valid
- **Location constraints**: Validate region-specific feature availability
- **Resource dependencies**: Check Azure resource prerequisite relationships
- **API version compatibility**: Ensure feature combinations match Azure API versions
- **Performance tier validation**: Validate Azure performance tier constraints
- **Field conditional validation**: Validate field combinations based on Azure API constraints

### Boolean Comparison Best Practices in CustomizeDiff

See [Boolean Comparison Best Practices in CustomizeDiff][azure-diff-booleans] for the distinction between an old/new boolean predicate and a callback that can inspect the configuration.

- `CustomizeDiff` validations should be thoroughly tested with acceptance tests to ensure they work correctly:
- Test invalid configurations that should trigger validation errors
- Test valid configurations that should pass validation
- Test edge cases and boundary conditions
- Use `ExpectError: regexp.MustCompile()` to verify specific error messages
- Test all possible combinations of field values that trigger different validation paths

See the [CustomizeDiff testing examples][tests-diff].

---

## Azure Schema Design and Flattening Guidelines

### Schema Flattening for Improved User Experience

Apply [IMPL-SCHEMA-011] to the inputs users can control, not just the number of SDK fields. Compare the [two HCL shapes][azure-flatten-example], then trace [what happens when the last rule is removed][azure-flatten]. A wrapper can disappear from Terraform configuration and still be needed in the Azure request.

---

## Azure API Value Validation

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

Under [IMPL-SCHEMA-004], compare the [full enum and supported subset][schema-enums]. An SDK constant from another service or discriminator branch is not evidence that this operation accepts it.

## Related Implementation Guidance (On-Demand)

### **Schema & Testing**
- **Schema Patterns**: [schema-patterns.md](./schema-patterns.md) - Field types and Azure schema helpers
- **Validation**: [schema-validation.md](./schema-validation.md) - Validators and SDK enums
- **Breaking changes**: [schema-transitions.md](./schema-transitions.md) - SixPointOh usage

### **Quality & Evolution**
- **Code Clarity**: [code-clarity-enforcement.md](./code-clarity-enforcement.md) - Code quality standards
- **Migration Guide**: [migration-guide.md](./migration-guide.md) - Provider evolution patterns
- **API Evolution**: [api-evolution-patterns.md](./api-evolution-patterns.md) - Azure API versioning

### **Specialized Areas**
- **Security**: [security-compliance.md](./security-compliance.md) - Azure security patterns
- **Performance**: [performance-optimization.md](./performance-optimization.md) - Azure provider optimization

---

<!-- Contract Rule References -->

[IMPL-SCHEMA-004]: ../../rules/implementation/IMPL-SCHEMA-004.md#impl-schema-004
[IMPL-SCHEMA-011]: ../../rules/implementation/IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-020]: ../../rules/implementation/IMPL-SCHEMA-020.md#impl-schema-020
[IMPL-WF-001]: ../../rules/implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../../rules/implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001C]: ../../rules/implementation/IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-006A]: ../../rules/implementation/IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[azure-diff-booleans]: ./azure-diff.md#azure-diff-booleans
[azure-flatten]: ./azure-flatten.md#azure-flatten
[azure-flatten-example]: ./azure-flatten.md#azure-flatten-example
[impl-diff]: ./implementation-diff.md#impl-diff
[impl-model]: ./implementation-guide.md#impl-model
[impl-replacement]: ./implementation-diff.md#impl-replacement
[impl-state-writes]: ./implementation-mapping.md#impl-state-writes
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-untyped-clients]: ./implementation-clients.md#impl-untyped-clients
[impl-untyped-resource]: ./implementation-guide.md#impl-untyped-resource
[schema-enums]: ./schema-validation.md#schema-enums
[tests-diff]: ../testing/testing-plans.md#tests-diff

<!-- PROVIDER-GUIDELINES-EOF -->
