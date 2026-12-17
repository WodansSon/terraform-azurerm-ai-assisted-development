---
applyTo: "internal/**/*_test.go"
description: Testing guidelines for Terraform AzureRM provider Go files - test execution protocols, patterns, and Azure-specific considerations.
---

# Testing Guidelines


This guide is a companion to the [testing contract](./testing-compliance-contract.instructions.md).

When selected, read this guide to EOF and verify `TESTING-GUIDELINES-EOF` as the final marker. Stop if either check fails.

Use this guide for testing patterns and Azure-specific testing heuristics.
Use the `acceptance-testing` skill for acceptance-test execution workflow, environment prerequisites, and failure triage.
If this guide conflicts with the testing contract, follow the testing contract and update this guide to re-align.


## Efficient Testing with ImportStep

### Import round trips and expected values

Choose checks by the object under test, even when both blocks share a Terraform type and label. See `TEST-PATTERN-002` and `TEST-PATTERN-015` in the [testing contract](./testing-compliance-contract.instructions.md).

| Successful step | What the test checks |
| --- | --- |
| Managed resource apply | `ExistsInAzure(r)` checks the remote object. `data.ImportStep()` then compares imported and prior state when import is supported. No routine per-field checklist. |
| [Data source read](#data-source-lookup-and-state) | Explicit `check.That(data.ResourceName).Key(...)` assertions check the returned state at `data.azurerm_example.test`. No `ExistsInAzure` or import step for the lookup. |

**Recommended Pattern - ExistsInAzure Check:**
```go
func TestAcc{{RESOURCE_NAME}}_basic(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_{{RESOURCE_SLUG}}", "test")
    r := {{RESOURCE_HELPER}}{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.basic(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
            ),
        },
        data.ImportStep(),
    })
}
```

**When the value matters:** Suppose `mode = "Premium"` should produce a computed `effective_mode` of `Premium`. If Read returns `Standard` both after apply and during import, the states agree. The [focused assertion below](#essential-test-patterns) catches the wrong result.

**When an attribute cannot be imported:** Suppose Azure never returns `token`. In a checkout that matches ignore prefixes, `data.ImportStep("token")` also skips `token_enabled`. Check the affected keys before using that exclusion. A check on the apply step can verify the saved value of `token_enabled`, but cannot restore import coverage for it.

---

## Test Types

**Unit Tests:**
- Place in same package with `_test.go` suffix
- Identify the provider behavior that needs isolated coverage [before choosing assertions](#go-testing-patterns)
- Use a table when several inputs exercise the same decision
- No Azure credentials required

**Acceptance Tests:**
- Test against real Azure APIs with live credentials
- Package naming: `package servicename_test` (external test package)
- Test CRUD operations, imports, and state management
- Use acceptance testing framework

### Naming Conventions

**Unit Tests:** Follow the package's naming pattern, for example `TestStatusCodeRange_Ordering`.

**Acceptance Tests:** `TestAccResourceName_scenario`
- Example: `TestAcc{{RESOURCE_NAME}}_basic`
- Example: `TestAcc{{RESOURCE_NAME}}_requiresImport`
- Use underscores to separate logical components: `TestAccResourceName_featureGroup_specificScenario`
- Example: `TestAcc{{RESOURCE_NAME}}_{{FEATURE_GROUP}}_{{SCENARIO_NAME}}`

**Test Helper Functions:** Use camelCase (Go convention for unexported functions)
- Example: `{{featureGroup}}{{scenarioName}}(data acceptance.TestData) string`
- Example: `with{{NestedBlockName}}(data acceptance.TestData) string`
- Example: `basicConfiguration(data acceptance.TestData) string`

**Key Distinction:**
- **Test function names**: Use underscores for logical separation (`_featureGroup_scenario`)
- **Helper function names**: Use camelCase following Go naming conventions for unexported functions

For example, `TestAccExample_basic` uses `r.basic(data)` for the minimum configuration. A separate `TestAccExample_basic_withTags` can use `r.withTags(data)` to exercise optional tags. The helper returns Terraform configuration; the test runs it and checks the result.

### Config Helper Composition

- In helper functions that return `fmt.Sprintf(...)` acceptance-test configuration, pass one-use nested helper calls directly into `fmt.Sprintf(...)` rather than assigning locals like `template := r.template(data)` or `config := r.basic(data)` only to forward them once.
- Keep a local variable only when the nested helper result is reused, transformed, or clearly improves readability.

### Embedded Terraform Formatting

- In embedded Terraform configuration blocks inside `*_test.go` files, use two spaces for Terraform configuration indentation and never tabs.
- Preserve the surrounding heredoc formatting when editing an existing acceptance-test config block.
- If editor tab rendering makes indentation ambiguous, use the examples below as the source of truth for what valid and invalid embedded Terraform formatting look like.

**Recommended Pattern:**
```go
func (r ExampleResource) withTags(data acceptance.TestData) string {
        return fmt.Sprintf(`
resource "azurerm_example" "test" {
  name                = "acctest-example-%d"
  resource_group_name = azurerm_resource_group.test.name
  location            = azurerm_resource_group.test.location

  tags = {
    environment = "acctest"
  }
}
`, data.RandomInteger)
}
```

**Invalid Pattern:**
```go
func (r ExampleResource) withTags(data acceptance.TestData) string {
    return fmt.Sprintf(`
resource "azurerm_example" "test" {
<TAB>name = "acctest-example-%d"
<TAB>resource_group_name  = azurerm_resource_group.test.name
     location<TAB><TAB>   = azurerm_resource_group.test.location

<TAB>tags = {
<TAB>  environment = "acctest"
<TAB>}
}
`, data.RandomInteger)
}
```

- In the invalid example, `<TAB>` represents a literal tab character. That sample intentionally mixes tab-prefixed lines, space-indented lines, and tabs-plus-spaces within a single configuration line so formatting drift stays obvious even in editors that render tabs with a Terraform-sized tab width.

### Helper Struct Naming

- In acceptance test files under `internal/services/**`, use one canonical helper struct name per Terraform resource or data source.
- If the surface already has an established canonical helper type, keep using that same type across all related acceptance tests and generated identity tests.
- For new surfaces without an established helper type, prefer `ToCamel(x)Resource` for resources and `ToCamel(x)DataSource` for data sources.
- Keep that same helper type across all acceptance test variants for the same Terraform surface, not just the main file: resource tests, list tests, identity-related tests, and any other helper-instantiating tests should all use the same canonical type.
- Generated identity tests under `*_identity_gen_test.go` should use that same helper type directly rather than introducing a separate `SomethingIdentityResource` helper, alias, or wrapper.
- The rule matters because the canonical helper types for a Terraform surface must remain the single source of truth, and generated identity tests must use those same types directly so generated files do not churn.

### Go Testing Patterns

Under `TEST-WF-006` and `TEST-PATTERN-005` in the [testing contract](./testing-compliance-contract.instructions.md), start with the behavior, not an assertion library.

| Change | What would the test prove? |
| --- | --- |
| A field uses `validation.StringInSlice(...)` or nested `validation.All(...)` and `validation.Any(...)` | Checking the SDK error text or inspecting the schema would only repeat the implementation. Keep the helpers inline without a dedicated test. |
| A short inline check parses one field | The closure alone is not a reason to extract a helper or demand a test. If a formerly valid configuration was rejected, exercise that configuration in the affected Terraform scenario. |
| A service validator parses ranges and compares endpoints | A formatting check alone cannot detect reversed endpoints. Test the provider's ordering decision directly. |
| A rule depends on another argument at plan time | Exercise the [invalid combination](#customizediff-testing-patterns) through Terraform, not a unit test of either field in isolation. |

Suppose `StatusCodeRange` is the service's existing multi-stage validator. These inputs all match the range format. Only the first is strictly increasing. The comment explains why the test belongs in the unit test file; `// Test the validator` would not.

```go
// The format check accepts equal or reversed endpoints, so a regression in
// the provider's ordering check would let invalid ranges through.
func TestStatusCodeRange_Ordering(t *testing.T) {
	for _, tc := range []struct {
		value string
		valid bool
	}{
		{"301-302", true},
		{"301-301", false},
		{"302-301", false},
	} {
		t.Run(tc.value, func(t *testing.T) {
			_, errs := StatusCodeRange(tc.value, "status_code_range")
			if (len(errs) == 0) != tc.valid {
				t.Errorf("expected valid=%t for %q, got errors: %+v", tc.valid, tc.value, errs)
			}
		})
	}
}
```

The example uses the package's ordinary Go test style. For a provider-defined function, `TEST-WF-005` instead exercises the function through `resource.UnitTest`. For Azure lifecycle behavior, use the [acceptance harness](#import-round-trips-and-expected-values), not a mocked client replaying fixed API bodies.

---

## Essential Test Patterns

**Expected value after apply:** In the [mode example](#import-round-trips-and-expected-values), `r.premium(data)` configures `mode = "Premium"`. Check the computed result on the apply step and keep the separate import comparison.
```go
func TestAccResourceName_effectiveMode(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource_name", "test")
    r := ResourceNameResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.premium(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("effective_mode").HasValue("Premium"),
            ),
        },
        data.ImportStep(),
    })
}
```

**RequiresImport Test:**
```go
func TestAccResourceName_requiresImport(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource_name", "test")
    r := ResourceNameResource{}
    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.basic(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
            ),
        },
        data.RequiresImportErrorStep(r.requiresImport),
    })
}
```

### **Azure Testing Best Practices**
- Be aware that acceptance tests create real Azure resources
- Ensure Azure credentials are properly configured when needed
- Consider costs and cleanup requirements for acceptance tests
- Unit tests are safe and can be run without Azure resources

**These practices help maintain awareness of Azure resource implications while enabling effective testing workflows.**

---

## CustomizeDiff Testing

**Why Important:**
- CustomizeDiff prevents invalid Azure API calls
- Enforces Azure service field combination requirements
- Provides clear error messages before resource operations

**Recommended Test Coverage:**
- **Error scenarios**: Test invalid field combinations with `ExpectError: regexp.MustCompile()`
- **Success scenarios**: Usually covered by other test cases (e.g., `basic`, `update`, and `complete`)
- **Edge cases**: Test boundary conditions and Azure service constraints

**CustomizeDiff Test Pattern:**
```go
func TestAccServiceName_featureName_customizeDiffValidation(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_service_name", "test")
    r := ServiceNameResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config:      r.invalidConfiguration(data),
            ExpectError: regexp.MustCompile("`configuration` is required when `enabled` is `true`"),
        },
    })
}
```

CustomizeDiff validations are essential for enforcing Azure API constraints and preventing invalid configurations. Testing these validations provides comprehensive coverage of both success and failure scenarios.

### Why CustomizeDiff Testing is Important

**Azure API Constraint Enforcement:**
- CustomizeDiff validations prevent invalid API calls that would fail at runtime
- They enforce Azure service-specific field combination requirements
- They validate complex resource dependencies before Azure API interaction
- They provide clear error messages to users before resource `creation`/`update`

**Testing Best Practices:**
- **Error Scenarios**: Test all invalid field combinations that should trigger validation errors
- **Success Scenarios**: Usually covered by other test cases (e.g., `basic`, `update`, and `complete`)
- **Edge Cases**: Test boundary conditions and corner cases
- **Error Message Validation**: Verify specific error messages using `ExpectError: regexp.MustCompile()`
- **Field Path Accuracy**: Ensure error messages include correct field paths and constraints
- **Azure API Alignment**: Test that validations match actual Azure API behavior

### CustomizeDiff Testing Best Practices

**Property Validation Boundary:** The [range example](#go-testing-patterns) checks a single value. A unit test of that validator cannot establish whether a particular mode permits the range. Exercise that separate plan decision under `TEST-PATTERN-006`.

### Provider Feature-Flagged CRUD Branch Coverage

When a provider-level `features` setting changes create, update, delete, import, overwrite, or destroy semantics, the default lifecycle matrix may leave the non-default branch unproven even when `basic`, `requiresImport`, `complete`, `update`, and import coverage are already present.

A practical high-signal pattern is:

- apply prerequisite infrastructure first
- use `CheckWithClientForResource`, `CheckWithClientWithoutResource`, or `CheckWithClient`, as appropriate, to create or modify the pre-existing remote object outside Terraform
- apply the feature-enabled configuration that exercises the non-default branch
- verify overwrite, adoption, or the equivalent changed-branch behavior with one focused proof point, such as a changed field that would fail without the feature-enabled path

**Generalized Pattern:**
```go
func TestAcc{{RESOURCE_NAME}}_featureFlaggedBranch(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_{{RESOURCE_SLUG}}", "test")
    r := {{RESOURCE_HELPER}}{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.prerequisites(data),
            Check: acceptance.ComposeTestCheckFunc(
                data.CheckWithClientForResource(r.createOutsideTerraform(data), "azurerm_{{PREREQUISITE_RESOURCE_TYPE}}.test"),
            ),
        },
        {
            Config: r.featureEnabled(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("{{FIELD_NAME}}").HasValue("{{EXPECTED_VALUE}}"),
            ),
        },
        data.ImportStep(),
    })
}
```

Here `createOutsideTerraform` returns the harness's `acceptance.ClientCheckFunc`. In this illustrative callback, `r.setupRequest` builds the service-specific ID and payload from the prerequisite state and test data; `serviceclient` is the service's `client` package and `ExampleClient` stands for its generated client. The 30-minute bound illustrates one operation, not a harness default.

```go
func (r ExampleResource) createOutsideTerraform(data acceptance.TestData) acceptance.ClientCheckFunc {
	return func(ctx context.Context, clients sdk.ClientProvider, state *pluginsdk.InstanceState) error {
		id, payload, err := r.setupRequest(data, state)
		if err != nil {
			return err
		}
		client := serviceclient.From(clients).ExampleClient
		pollCtx, cancel := context.WithTimeout(ctx, 30*time.Minute)
		defer cancel()
		return client.CreateOrUpdateThenPoll(pollCtx, id, payload)
	}
}
```

**Resource-Scoped Variant:**
```go
{
    Config: r.prerequisites(data),
    Check: acceptance.ComposeTestCheckFunc(
        data.CheckWithClientForResource(r.prepareRelatedResource(data), "azurerm_{{RELATED_RESOURCE_TYPE}}.source"),
        data.CheckWithClientForResource(r.mutateRelatedResource(data), "azurerm_{{RELATED_RESOURCE_TYPE}}.source"),
    ),
},
```

That resource-scoped form is the pattern to use when the pre-existing remote setup or mutation needs the state of a related Terraform-managed object instead of `data.ResourceName`.

Use the helper variants this way:

- use `CheckWithClientForResource(...)` when setup depends on a related Terraform-managed prerequisite resource
- use `CheckWithClientWithoutResource(...)` when no Terraform state object is needed; its callback receives `nil` state, so use inputs captured by the callback instead
- use `CheckWithClient(...)` when the main resource is already in state and you are mutating a related remote object, not when proving a create-time pre-existing-remote-object branch

**Troubleshooting callback failures** (see `TEST-PATTERN-012` in the [testing contract](./testing-compliance-contract.instructions.md)):

- **Missing deadline:** In the example above, `client.CreateOrUpdateThenPoll(ctx, id, payload)` would pass the unbounded callback context through if the provider did not supply a deadline. Passing `pollCtx` instead adds a deadline without losing parent cancellation or extending an earlier deadline.
- **Subscription quota exhausted:** A longer timeout does not free capacity. If two packages in the same `go test` invocation contend for the quota, `-parallel=1` alone does not serialize them; `-p=1` limits package concurrency for that invocation. Independent jobs sharing the subscription need separate scheduling or isolation.

Prefer this direct Azure setup pattern over creating two Terraform-managed resources that intentionally target the same remote ID. Keep the scenario narrow and usually prove the shared branch behavior with one focused test unless sibling resources differ materially.

**Comprehensive Test Coverage:**
```go
func TestAccServiceName_customizeDiffValidation(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_service_name", "test")
    r := ServiceNameResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        // Test invalid configuration
        {
            Config:      r.invalidConfiguration(data),
            ExpectError: regexp.MustCompile("`configuration` is required when `enabled` is `true`"),
        },
    })
}
```

**Azure-Specific Validation Testing:**
- Test Azure service-specific constraints (SKU dependencies, region limitations, etc.)
- Validate Azure API field combination requirements
- Test Azure resource lifecycle constraints
- Verify Azure service version-specific validations

### CustomizeDiff Testing Patterns

**For complete CustomizeDiff implementation patterns, import requirements, and detailed examples, see:** [Implementation Guide - CustomizeDiff Import Requirements](./implementation-guide.instructions.md#customizediff-import-requirements)

**Testing Azure-Specific CustomizeDiff Validation:**

**Essential Test Coverage:**
- **Error scenarios**: Test invalid field combinations with `ExpectError: regexp.MustCompile()`
- **Success scenarios**: Reuse lifecycle coverage when it proves the expected outcome. A successful apply alone does not show whether Terraform replaced the resource.
- **Edge cases**: Test boundary conditions and Azure service constraints

**Key Testing Requirements:**
- Test Azure service-specific constraints (SKU dependencies, region limitations, etc.)
- Validate Azure API field combination requirements
- Test Azure resource lifecycle constraints
- Verify Azure service version-specific validations

**For Azure-specific CustomizeDiff behaviors and validation patterns, see:** [Azure Patterns - CustomizeDiff Validation](./azure-patterns.instructions.md#customizediff-validation)

### Replacement checks

Compare the [field removal test](./schema-patterns.instructions.md#field-removal-forcenew-testing) with the [in-place update](#resource-update-test) under `TEST-PATTERN-002`:

- `ResourceTest` replaces `ConfigPlanChecks` on configured, non-plan-only steps with a guard against replacement of `data.ResourceName`. Adding a positive replacement check to that step does not override the runner.
- `ResourceTestIgnoreRecreate` preserves the supplied checks for the whole test and retains destroy verification. The runner permits replacement; the `PreApply` check on the transition requires it. In a mixed test, use `ResourceActionUpdate` for a step expected to update the object in place.
- On an apply step, `ExpectNonEmptyPlan` expects changes in the follow-up refresh plan, not replacement in the original plan. That can be appropriate after a deliberate out-of-band deletion, not as proof of replacement. A `PlanOnly` step cannot use `PreApply`.

---

## Acceptance Testing Patterns

### Basic Resource Test

In the [basic existence and import example](#import-round-trips-and-expected-values), `r.basic(data)` supplies only required arguments and blocks (`TEST-PATTERN-001`). For example, if only `name` and `location` are required, omit optional `tags` and leave `mode` unset even if its default is known. The test can still assert the default.

If the schema requires exactly one of two otherwise optional inputs, include one. If an extra block is required only when opting into `Premium`, leave both the mode and block out of `basic` and test them together in `complete` or a focused test.

### Resource Update Test

Use the **reset** case in the [Optional + Computed example](./schema-patterns.instructions.md#optionalcomputed-field-testing) under `TEST-PATTERN-002`. The [configuration helpers](./schema-patterns.instructions.md#advanced-pattern-helpers) keep the address, name, and tier fixed. The first `basic` checks the Create default. Returning to `basic` after setting `Premium` checks a different behavior: the provider plans and writes `Standard` on removal.

If the plan instead retains `Premium`, refresh and import can agree and the next plan can be empty. The final `HasValue` catches the failed reset. For intentional retention, expect `Premium` instead. Use `DoesNotExist()` only when the key should actually disappear from state.

```go
func TestAccResource_update(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.basic(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Standard"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.updated(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Premium"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.basic(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Standard"),
            ),
        },
        data.ImportStep(),
    })
}
```

### Resource Requires Import Test
```go
func TestAcc{{RESOURCE_NAME}}_requiresImport(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_{{RESOURCE_SLUG}}", "test")
    r := {{RESOURCE_HELPER}}{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		{
			Config: r.basic(data),
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).ExistsInAzure(r),
			),
		},
		data.RequiresImportErrorStep(r.requiresImport),
	})
}
```
---

## Data Source Testing Patterns

### Data source lookup and state

The managed resource supplies the test data. The data source is the object being checked (`TEST-PATTERN-009` and `TEST-PATTERN-015`). `BuildTestData` joins the supplied type and label with a dot. Without `data.`, a test can pass by reading the managed resource when both blocks share a type and label.

Suppose `complete(data)` configures the primary location and one endpoint named `primary`. This read-only lookup normalizes the location and returns `endpoints` as a list of objects. Checking that the backing resource exists would not detect a missing endpoint in the lookup result. The test uses only explicit state assertions.

**Basic Data Source Test:**
```go
func TestAcc{{DATA_SOURCE_NAME}}_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "data.azurerm_{{DATA_SOURCE_SLUG}}", "test")
	r := {{DATA_SOURCE_HELPER}}{}

	data.DataSourceTest(t, []acceptance.TestStep{
		{
			Config: r.basic(data),
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).Key("location").HasValue(location.Normalize(data.Locations.Primary)),
				check.That(data.ResourceName).Key("endpoints.#").HasValue("1"),
				check.That(data.ResourceName).Key("endpoints.0.name").HasValue("primary"),
			),
		},
	})
}
```

**Data Source Test Configuration Pattern:**
```go
func ({{DATA_SOURCE_HELPER}}) basic(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

data "azurerm_{{DATA_SOURCE_SLUG}}" "test" {
  name                = azurerm_{{RESOURCE_SLUG}}.test.name
  resource_group_name = azurerm_{{RESOURCE_SLUG}}.test.resource_group_name
}
`, {{RESOURCE_HELPER}}{}.complete(data))
}
```

**Adapting the example:**

- Keep `complete(data)` inline when it supplies the endpoint. A lookup that only needs the name can use `basic(data)` if the fuller setup adds unrelated dependencies.
- Here `location.Normalize` converts `West US` to `westus`. If Read preserves the input, expect that value instead. `Key("location").Exists()` checks for a nonempty value, not the correct location.
- Index `0` is predictable because this list has one element. For an unordered collection, check membership rather than position. For a map, use the exact key and casing written to state.

---

## Test Organization and Structure

### Acceptance Test File Structure
- **Test function placement**: Test functions should be placed before the `Exists` function in the test file
- **Helper function placement**: Test configuration helper functions should be placed after the `Exists` function
- **No duplicate functions**: Remove any duplicate or old test functions to maintain clean file structure
- **Consistent ordering**: Place tests in logical order (basic, update, requires import, other scenarios)

### Test Case Consolidation Guidelines

**Managed resource scenarios (`TEST-WF-002`):**
- **Basic Test**: Configure only required arguments and blocks, including any [conditional requirements needed for a valid minimum](#basic-resource-test).
- **Complete Test**: Exercise required and optional arguments and blocks that can be configured together.
- **Update Test**: Change mutable values in place and verify removal or disabling where applicable.
- **Import Validation**: Check the [import round trip](#import-round-trips-and-expected-values) when import is supported.
- **RequiresImport Test**: Import conflict detection for resources by default; only omit it when the resource pattern gives a concrete reason it is not applicable

**Avoid Excessive Test Cases:**
- Multiple basic tests with minor variations
- Separate tests for each individual field
- Redundant validation tests that don't add value
- Over-testing obvious functionality

### Cross-Implementation Consistency Requirements

Compare outcomes for [shared and variant-specific behavior](./implementation-guide.instructions.md#cross-implementation-consistency-validation). Under `TEST-WF-001` and `TEST-PATTERN-006`, target changed behavior not already covered.

For example, if only one variant supports `Premium`, test its conditional requirement there. On a variant that rejects `Premium` outright, the same configuration would exercise the tier validator, not the conditional requirement.

---

## Azure-Specific Testing Guidelines

### Resource Existence Checks

The [basic test](#import-round-trips-and-expected-values) passes `r` to `ExistsInAzure`. Whether the managed resource is typed or untyped, the harness calls the same `Exists` method on that test helper (`TEST-PATTERN-001`). It supplies a deadline and the resource's primary Terraform state.

Here `serviceclient` represents the service's `client` package and `examples` its generated SDK package. The ID comes from canonical Terraform state, not an Azure response. Use the resource's actual parser (which may be in `commonids`) and check whether its `Get` requires options.

```go
func ({{RESOURCE_HELPER}}) Exists(ctx context.Context, clients sdk.ClientProvider, state *pluginsdk.InstanceState) (*bool, error) {
	id, err := examples.ParseExampleID(state.ID)
	if err != nil {
		return nil, err
	}

	resp, err := serviceclient.From(clients).Examples.Get(ctx, *id, examples.DefaultGetOperationOptions())
	if err != nil {
		return nil, fmt.Errorf("retrieving %s: %+v", *id, err)
	}

	return pointer.To(resp.Model != nil), nil
}
```

This lookup uses a returned model as proof of existence. Where the service reports absence through a not-found error, a helper can return `pointer.To(false), nil` for that confirmed response. An authorization error or timeout does not establish absence.

### Azure Test Cleanup Issues

Use `TEST-PATTERN-016` in the [testing contract](./testing-compliance-contract.instructions.md) to separate Terraform destroy from the check that follows it.

**Ordinary teardown.** The [basic resource test](#import-round-trips-and-expected-values) ends after import. With nonempty state the framework attempts destroy, then `ResourceTest` checks the tested object using its pre-destroy state and `Exists`. No manual Delete call is missing. In the [lookup example](#data-source-lookup-and-state), Terraform destroys the managed setup, not the object merely read by the data source.

**Destruction as a test step.** Suppose `r.original(data)` deliberately retains a recoverable object on deletion. `r.recovered(data)` requests recovery of the same object and restores the normal cleanup settings. The test needs destruction between the two applies, not after the last import:

```go
data.ResourceTest(t, r, []acceptance.TestStep{
	data.ApplyStep(r.original, r),
	data.ImportStep(),
	{
		Config:  r.original(data),
		Destroy: true,
	},
	{
		Config: r.recovered(data),
		Check: acceptance.ComposeTestCheckFunc(
			check.That(data.ResourceName).ExistsInAzure(r),
			check.That(data.ResourceName).Key("recovery_id").HasValue(data.RandomString),
		),
	},
	data.ImportStep(),
})
```

Here the original object alone stores `data.RandomString` as a recovery marker. The recovery configuration does not supply it, and Read exposes it as `recovery_id`. Mere existence would also pass after a fresh creation. Check the service's actual recovery signal and what happens if the test stops before recovery. The [upstream recovery scenario](https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L253) illustrates the destroy and reapply sequence.

**Exceptional cleanup.** A callback creates a child outside state. If deleting the managed parent also removes that child, identify where that behavior is established. If the parent only detaches the child, the test needs another cleanup path. An existence check on the parent cannot distinguish those outcomes. Conversely, if Delete deliberately leaves a built-in policy in place, skipping the policy's absence check can be correct without skipping Terraform destroy.

**Failure triage.** A post-test warning may mean destroy failed or the absence check failed after destroy. Inspect the underlying error before a rerun (`TEST-RUN-001`). For example, a service may already default to purge on deletion but prohibit purging protected objects. Setting the flag to `true` again cannot fix that failure.

---

## Related Specialized Guidance

Use the `acceptance-testing` skill for:

- acceptance-test execution workflow
- environment prerequisites and narrow rerun commands
- failure triage and cleanup-oriented troubleshooting

Other specialized references:

### **Advanced Testing Patterns**
- **Troubleshooting**: [troubleshooting-decision-trees.instructions.md](./troubleshooting-decision-trees.instructions.md) - Debugging test failures, common issues
- **Error Patterns**: [error-patterns.instructions.md](./error-patterns.instructions.md) - Error handling in tests, debugging patterns

### **Test Infrastructure**
- **Performance**: [performance-optimization.instructions.md](./performance-optimization.instructions.md) - Test performance, scalability testing
- **Security**: [security-compliance.instructions.md](./security-compliance.instructions.md) - Security testing patterns, compliance validation

### **Test Evolution**
- **Migration Guide**: [migration-guide.instructions.md](./migration-guide.instructions.md) - Test migration patterns, breaking change testing
- **API Evolution**: [api-evolution-patterns.instructions.md](./api-evolution-patterns.instructions.md) - Testing API changes, version compatibility
---

<!-- TESTING-GUIDELINES-EOF -->
