# Testing Guidelines


This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-GUIDELINES-EOF` as the final marker. Stop if either check fails.

Use this guide to distinguish test types and host packages. Follow the applicable testing rules to individual worked examples.
Use the [`acceptance-testing`](../../skills/acceptance-testing/SKILL.md) skill for acceptance-test execution workflow, environment prerequisites, and failure triage.
If this guide conflicts with the testing contract, follow the testing contract and update this guide to re-align.


<a name="tests-types"></a>

## Test Types

**Unit Tests:**
- Use `_test.go` in the package under test for an unexported validator. For the [public function test][function-check], use `package function_test`: the Framework factory imports `function` through registration, so importing the factory from `package function` would create a cycle.
- Identify the provider behavior that needs isolated coverage [before choosing assertions][tests-unit]
- Use a table when several inputs exercise the same decision
- Pure expansion and validation run offline. Check [Framework configuration][tests-feature-flags] separately.

**Acceptance Tests:**
- Test against real Azure APIs with live credentials
- Follow the [host package][tests-fixtures], including when a parent suite hosts the child.
- Test CRUD operations, imports, and state management
- Use acceptance testing framework

## Related Specialized Guidance

Use the [`acceptance-testing`](../../skills/acceptance-testing/SKILL.md) skill for:

- acceptance-test execution workflow
- environment prerequisites and narrow rerun commands
- failure triage and cleanup-oriented troubleshooting

Other specialized references:

### **Advanced Testing Patterns**
- **Troubleshooting**: [troubleshooting-decision-trees.md](../implementation/troubleshooting-decision-trees.md) - Debugging test failures, common issues
- **Error Patterns**: [error-patterns.md](../implementation/error-patterns.md) - Error handling in tests, debugging patterns

### **Test Infrastructure**
- **Performance**: [performance-optimization.md](../implementation/performance-optimization.md) - Test performance, scalability testing
- **Security**: [security-compliance.md](../implementation/security-compliance.md) - Security testing patterns, compliance validation

### **Test Evolution**
- **Migration Guide**: [migration-guide.md](../implementation/migration-guide.md) - Test migration patterns, breaking change testing
- **API Evolution**: [api-evolution-patterns.md](../implementation/api-evolution-patterns.md) - Testing API changes, version compatibility
---

<!-- Cross-Document Section Anchors -->

[tests-feature-flags]: ./testing-features.md#tests-feature-flags
[tests-fixtures]: ./testing-fixtures.md#tests-fixtures
[tests-unit]: ./testing-unit.md#tests-unit

<!-- External Sources and Examples -->

[function-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L18-L47

<!-- TESTING-GUIDELINES-EOF -->
