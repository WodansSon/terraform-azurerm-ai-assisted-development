# Code Clarity and Policy Enforcement Guidelines


This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `CODE-CLARITY-ENFORCEMENT-EOF` as the final marker. Stop if either check fails.

Use this guide for comment discipline, code-clarity heuristics, and worked implementation-quality patterns.
If this guide conflicts with the implementation contract, follow the contract and update this guide to re-align.

For authoritative code-clarity compliance, use the implementation contract as the source of truth for [IMPL-CODE-*][impl-code-rules] rules.
This guide stays focused on review heuristics, worked examples, and quick decision aids.


**Related Guidelines:**
- **Core Implementation**: [implementation-style.md](./implementation-style.md) - Coding standards and organization
- **Azure Patterns**: [azure-patterns.md](./azure-patterns.md) - PUT and PATCH operations
- **Plan validation**: [azure-diff.md](./azure-diff.md) - CustomizeDiff examples
- **Testing**: [testing-guidelines.md](../testing/testing-guidelines.md) - Test types and package selection


<a name="clarity-comments"></a>

## Comment Discipline Heuristics

Apply [IMPL-CODE-001] before removing a comment. Preserve required explanations: the [PATCH justification][IMPL-PATCH-002] above the request, the [unit-test rationale][tests-unit] and the `// NOTE: O+C` explanation between `Optional` and `Computed` in the [rename example][api-boolean-rename].

Suppose a generated request uses an `int` with `omitempty`. The service accepts `size: 0` as a reset and leaves size unchanged on omission. The contributor uses this local request type instead:

```go
// The SDK omits zero, so it cannot send an explicit size reset.
type sizeChange struct {
	Size *int `json:"size,omitempty"`
}
```

Under [IMPL-EVID-002], keep the workaround when a pointer to zero sends `{"size":0}` and `nil` sends `{}`. If the reason is missing or says only `// Use a pointer`, both Git reviews request the explanation as an Issue, not a return to the SDK type. If the caller passes `nil` for a planned reset, the lost reset is a separate defect even with the comment. Moving the standard SDK call into a helper without changing behavior needs no workaround comment.

For discretionary comments, first try a clearer name or extract the operation. Compare `// Set the default` with the reasons below. Keep a reason only when the implementation needs it and the evidence supports it.

| Case | Context the code alone does not convey |
| --- | --- |
| Azure behavior | `// The target can briefly reappear after the first 404.` |
| SDK limitation | `// GetOk also reports false for a configured zero.` |
| Business rule | `// A tie goes to the earlier reservation, not the first entry returned.` |
| State handling | `// Read populates both aliases, so state cannot identify the configured name.` |

The last two examples do not require an Azure API quirk. In either typed or untyped code, a comment that merely repeats an assignment, nil check or call adds no such context.

---

## CustomizeDiff Import Requirements

Use the [CustomizeDiff imports][impl-diff-imports] and [callback pattern][impl-diff] for the resource type.

---

<a id="resource-implementation-standards"></a>

## Resource Implementation Standards

**Lifecycle**: Check the operations supported by the [registered surface][impl-model].

**Lifecycle logging**: Under [IMPL-CODE-002], omit `Creating %s` when Terraform already reports it. The [typed Read][errors-typed] would log the same removal twice if it logged before `MarkAsGone`. The [untyped Read][errors-untyped] logs once because `SetId("")` does not report the removal.

**Schema Validation**: Verify all required fields, validation functions, and type definitions

**ForceNew Logic**: Check that properties requiring resource recreation are properly marked

**Timeouts**: Ensure appropriate timeout values for Azure operations (often long-running)

---

<a id="azure-api-integration-standards"></a>

## Azure API Integration Standards

**Error Handling**: Verify proper handling of Azure API errors, including 404s during Read operations

**Polling**: Check for proper implementation of long-running operation polling

**API Versions**: Ensure correct and consistent Azure API versions are used

**Authentication**: Verify proper use of Azure client authentication patterns

---

<a id="state-management-requirements"></a>

## State Management Requirements

**Drift Detection**: Ensure Read operations properly detect and handle resource drift

**Import Functionality**: Verify resource import works correctly and sets all required attributes

**Nested Resources**: Check proper handling of complex nested Azure resource structures

**Resource IDs**: Ensure consistent Azure resource ID parsing and formatting

---

<a id="testing-standards"></a>

## Testing Standards

**Acceptance Tests**: Verify comprehensive test coverage including error scenarios

**Test Cleanup**: Trace [framework teardown and exceptional cleanup][tests-cleanup] under [TEST-PATTERN-016] and apply [REVIEW-TEST-005] during review.

**Multiple Regions**: Check if tests account for regional Azure service availability

**Test Configuration**: Verify test fixtures use appropriate Azure resource configurations

---

<a id="documentation-quality"></a>

## Documentation Quality

**Examples**: Ensure realistic and working Terraform configuration examples

**Attributes**: Verify all resource attributes are documented with correct types

**Import Documentation**: Check that import syntax and requirements are clearly documented

---

<a id="enforcement-priority"></a>

## Review Focus Areas

1. **Highest**: Comment discipline and self-documenting code
2. **High**: Strategic decision-making during implementation work
3. **High**: CustomizeDiff import requirements and Azure API integration
4. **Medium**: Resource implementation and state-management quality
5. **Medium**: Testing and documentation completeness

**Performance Decision Framework**: Use strategic guidance above to make rapid, correct decisions during active development work.

---

## Quick Decision Trees

### Comment examples

Apply the [comment checks][clarity-comments] to `// Update the policy` and the [PATCH justification][azure-update-method]. The first repeats the operation. The second identifies the field PUT ignores. The [policy removal example][azure-patch] shows why omission can leave a feature enabled.

### Cross-pattern consistency

Compare [shared behavior and variant constraints][impl-variants] under [IMPL-SCHEMA-001]. Different helpers can enforce the same rule.

### Azure API integration checks

For a long-running update, check the [method choice][azure-update-method] and removal behavior, then follow the poller and error paths. A justified PATCH can still fail during polling; a successful poll does not prove that removing a field cleared it.

### Implementation approach

Use the [implementation decision tree][impl-decisions] before selecting a template. A refactor alone is not an SDK migration request.

### Pointer defaults

Check what nil means before simplifying an assignment. The [pointer examples][impl-pointers] distinguish zero defaults, explicit values and SDK enum conversions. For a nonzero fallback, see the [nil guard][impl-patterns].

### Choosing where to validate

For a single argument, first check whether the schema can express the constraint directly ([IMPL-SCHEMA-005]). A [service name validator][azure-validation] does not need `CustomizeDiff`. When a rule depends on a combination of arguments or a transition that the schema cannot express, follow the [diff examples][impl-diff] and [IMPL-SCHEMA-013]. Test both a prohibited combination and a valid plan with an unresolved input.

---

## Performance Metrics & Success Indicators

### **Real-Time Decision Quality Checklist**
- **Comment Decision**: Check the reason for the comment against the applicable contract
- **Cross-Pattern Check**: Shared constraints verified against each affected variant
- **Azure Integration**: Check all applicable request, polling and error paths
- **Quality Gate**: Pre-submission validation criteria met
- **Consistency**: Related implementations checked for alignment

### **Session Performance Indicators**
- **High Performance**: 90%+ decisions made using decision trees
- **Optimal Consistency**: Zero cross-pattern validation misses
- **Enforcement Success**: Zero unnecessary comments accepted
- **Strategic Focus**: Primary effort on code clarity over commenting

### **Continuous Improvement Signals**
- **Decision Speed**: Decreasing time to reach enforcement decisions
- **Pattern Recognition**: Faster identification of Azure API quirks vs standard patterns
- **Refactoring Suggestions**: Increasing ratio of refactoring suggestions vs comment acceptance

---

## Context-Aware AI Optimization

### **Session Context Indicators**
- **Active Development**: User actively coding -> Apply real-time decision trees
- **Code Review**: User reviewing code -> Focus on consistency validation
- **Architecture Discussion**: User planning -> Emphasize strategic decision framework
- **Problem Solving**: User debugging -> Prioritize Azure API integration patterns

### **Smart Pattern Recognition**
- **Resource Type Context**: Automatically apply VMSS/Storage/Network specific patterns
- **Implementation Approach**: Identify the surface and its supported operations
- **Azure Service Context**: Recognize CDN/Compute/Database specific enforcement needs
- **Development Phase**: Adjust guidance intensity based on implementation vs maintenance mode

### **Adaptive Enforcement Intensity**
- **High Intensity**: New resource implementation, complex Azure services, cross-pattern validation
- **Medium Intensity**: Bug fixes, updates, standard patterns
- **Low Intensity**: Documentation updates, minor configuration changes

---

<!-- Contract Rule References -->

[IMPL-CODE-001]: ../../rules/implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-CODE-002]: ../../rules/implementation/IMPL-CODE-002.md#impl-code-002
[IMPL-EVID-002]: ../../rules/implementation/IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-002]: ../../rules/implementation/IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-005]: ../../rules/implementation/IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[REVIEW-TEST-005]: ../../rules/code-review/REVIEW-TEST-005.md#review-test-005
[TEST-PATTERN-016]: ../../rules/testing/TEST-PATTERN-016.md#test-pattern-016

<!-- Internal Section Anchors -->

[clarity-comments]: #clarity-comments

<!-- Cross-Document Section Anchors -->

[api-boolean-rename]: ./api-evolution-patterns.md#api-boolean-rename
[azure-patch]: ./azure-patterns.md#azure-patch
[azure-update-method]: ./azure-patterns.md#azure-update-method
[azure-validation]: ./azure-patterns.md#azure-validation
[errors-typed]: ./error-patterns.md#errors-typed
[errors-untyped]: ./error-patterns.md#errors-untyped
[impl-code-rules]: ../../contracts/implementation.md#impl-code-rules
[impl-decisions]: ./implementation-guide.md#impl-decisions
[impl-diff]: ./implementation-diff.md#impl-diff
[impl-diff-imports]: ./implementation-import.md#impl-diff-imports
[impl-model]: ./implementation-guide.md#impl-model
[impl-patterns]: ./implementation-guide.md#impl-patterns
[impl-pointers]: ./implementation-clients.md#impl-pointers
[impl-variants]: ./implementation-guide.md#impl-variants
[tests-cleanup]: ../testing/testing-cleanup.md#tests-cleanup
[tests-unit]: ../testing/testing-unit.md#tests-unit

<!-- CODE-CLARITY-ENFORCEMENT-EOF -->
