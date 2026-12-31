# Testing Guidelines


This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-GUIDELINES-EOF` as the final marker. Stop if either check fails.

Use this guide for testing patterns and Azure-specific testing heuristics.
Use the [`acceptance-testing`](../../skills/acceptance-testing/SKILL.md) skill for acceptance-test execution workflow, environment prerequisites, and failure triage.
If this guide conflicts with the testing contract, follow the testing contract and update this guide to re-align.


<a name="tests-import-step"></a>

## Efficient Testing with ImportStep

<a name="tests-round-trip"></a>

### Import round trips and expected values

For ordinary lifecycle tests, choose checks by the object under test, even when both blocks share a Terraform type and label. See [TEST-PATTERN-002] and [TEST-PATTERN-015] in the [testing contract](../../contracts/testing.md). [Release comparisons][tests-rolling] use different steps.

| Successful step | What the test checks |
| --- | --- |
| Managed resource apply | `ExistsInAzure(r)` checks the remote object. `data.ImportStep()` then compares imported and prior state when import supports a meaningful comparison. No routine per-field checklist. |
| [Data source read][tests-lookup] | Explicit `check.That(data.ResourceName).Key(...)` assertions check the returned state at `data.azurerm_example.test`. No `ExistsInAzure` or import step for the lookup. |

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

**When the value matters:** Suppose `mode = "Premium"` should produce a computed `effective_mode` of `Premium`. If Read returns `Standard` both after apply and during import, the states agree. The [focused assertion below][tests-patterns] catches the wrong result.

**When an attribute cannot be imported:** Suppose Azure never returns `token`. In a checkout that matches ignore prefixes, `data.ImportStep("token")` also skips `token_enabled`. Check the affected keys before using that exclusion. A check on the apply step can verify the saved value of `token_enabled`, but cannot restore import coverage for it.

<a name="tests-refresh"></a>

### Checking state after standalone refresh

Under [TEST-PATTERN-002], keep the [ordinary apply and import sequence][tests-round-trip] unless the scenario needs more evidence. In the current `ResourceTest` runner, the apply step's `Check` runs before the follow-up plans. With an ordinary successful apply followed by import, the harness also runs a refresh-only apply before import. Import then compares against the refreshed state, not a snapshot saved by the earlier `Check`.

**Focused regression.** Suppose a test must prove that a non-sensitive, creation-only `receipt` stays populated and that Read reports the service-selected `effective_mode` of `Standard` for this configuration. Fresh import cannot recover `receipt` and no other key shares its prefix. With no equivalent check, use these steps:

```go
data.ResourceTest(t, r, []acceptance.TestStep{
    {
        Config: r.basic(data),
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("receipt").IsNotEmpty(),
        ),
    },
    {
        RefreshState: true,
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).Key("receipt").IsNotEmpty(),
            check.That(data.ResourceName).Key("effective_mode").HasValue("Standard"),
        ),
    },
    data.ImportStep("receipt"),
})
```

The explicit refresh replaces the automatic refresh-only apply here. Its `Check` sees refreshed state before import. An empty plan would not catch a lost computed output, and import could reproduce the same wrong mode. `IsNotEmpty()` proves presence, not equality: if the exact value matters, compare it with the expected value. The [removal test][tests-update] answers a different question by changing configuration.

---

## Test Types

**Unit Tests:**
- Place in same package with `_test.go` suffix
- Identify the provider behavior that needs isolated coverage [before choosing assertions][tests-unit]
- Use a table when several inputs exercise the same decision
- No Azure credentials required

**Acceptance Tests:**
- Test against real Azure APIs with live credentials
- Package naming: `package servicename_test` (external test package)
- Test CRUD operations, imports, and state management
- Use acceptance testing framework

<a name="tests-runners"></a>

### Hand-built acceptance tests

Under [TEST-WF-007] in the [testing contract](../../contracts/testing.md), the deciding call is the one that runs the case. The [basic test][tests-round-trip] already uses `data.ResourceTest`. The examples below instead build a `resource.TestCase` by hand. Each `steps` variable holds the scenario's existing `[]resource.TestStep`.

**Parallel write-only test.** For [rotation and source switching][tests-write-only], replace the direct `resource.ParallelTest` call and its explicit AzureRM `ProtoV5ProviderFactories` initializer together. Keep the Terraform 1.11 gate on each case:

```go
acceptance.ParallelTest(t, resource.TestCase{
	TerraformVersionChecks: []tfversion.TerraformVersionCheck{
		tfversion.SkipBelow(version.Must(version.NewVersion("1.11.0"))),
	},
	Steps: steps,
})
```

**Non-parallel list query.** A case previously run by `resource.Test` does not become parallel just because it uses the same provider. Here the steps include setup, queries and result checks:

```go
acceptance.Test(t, resource.TestCase{
	TerraformVersionChecks: []tfversion.TerraformVersionCheck{
		tfversion.SkipBelow(tfversion.Version1_14_0),
	},
	Steps: steps,
})
```

**Additional provider.** In an ephemeral test that reads the result through `echo`, keep `ProtoV6ProviderFactories: acceptance.EchoProviderFactories(),` inside the case alongside the Terraform 1.10 gate and state checks. The wrapper supplies AzureRM, not `echo`. Removing every factory would break the assertion.

<a name="tests-specialized"></a>

### Specialized tests: follow the assertion

Use the linked tests for the indicated steps, not as templates for unrelated surfaces.

| Surface | Worked path |
| --- | --- |
| List, new or retrofit ([TEST-WF-003]) | The [base and filtered queries][list-filter] provision three objects, then use `Query: true` and `QueryResultChecks` on Terraform 1.14. The subscription can contain other objects; the group created by the test has exactly three. If testing exclusion, also put an object outside the filter so ignoring it fails. |
| List with required scope | With a [required group][list-schema] and no optional filter, the [group query][list-parent] is the base case. An empty scope is invalid. If the test promises a particular member, compare its [identity fields][list-identity] with the expected values; length alone could accept three different objects. |
| Ephemeral ([TEST-WF-004]) | Follow the [Terraform 1.10 case][ephemeral-check] through the [configuration][ephemeral-config]. The ephemeral result feeds the `echo` provider. `ExpectKnownValue` checks `echo.test` at `data["value"]`, not persisted ephemeral state. |
| Action ([IMPL-WF-004A]) | In the [Terraform 1.14 case][action-create], applying the triggering resource reaches `after_create`. Declaring the Action alone would not invoke it. The [Terraform 1.16 case][action-destroy] actually destroys the caller to reach `before_destroy`. `caller` and `on_failure` also require 1.16. Invocation alone does not prove a specific remote effect. |
| Function ([TEST-WF-005], [TEST-WF-006]) | The [Terraform 1.8 unit test][function-check] starts only the Framework provider with `resource.UnitTest`. Trace the [public call][function-call] to its checked outputs. Include the reason in a new test file, for example `// A nested ID must return the leaf name rather than its parent.` |

**Ephemeral test-only change.** Suppose `EphemeralResources()` returns a factory whose receiver lives in `resources/example_item/ephemeral.go`. Add `resources/example_item/ephemeral_test.go` under [TEST-WF-004]. A new test at the service root would not run when targeting `resources/example_item`. Report it as misplaced, not absent. A discoverable `open_test.go` in the correct package needs no rename. If the receiver itself is at the service root, explain why that target is unsupported rather than adding a test there.

If the case already runs in the parent's [sequential suite][tests-sequential], trace its registration and result check there under [TEST-WF-008]. Do not add a second copy beside the receiver.

<a name="tests-sequential"></a>

### Sequential acceptance suites

Suppose the developer wants the child cases to run in the parent's existing sequence. Under [TEST-WF-008] in the [testing contract](../../contracts/testing.md), extend the suite in the **parent's** test package. The registration and runners are the same whether the parent has a documented quota or the developer supplied no reason. For a single resource's own sequence, use its `resource_test.go`.

```go
func TestAccParent_sequential(t *testing.T) {
	acceptance.RunTestsInSequence(t, map[string]map[string]func(t *testing.T){
		"Parent": {
			"basic": testAccParent_basic,
		},
		"Child": {
			"basic":      testAccChild_basic,
			"identity":   testAccChild_resourceIdentity,
			"regression": testAccChild_regressionTest,
		},
		"ChildDataSource": {
			"basic": testAccChildDataSource_basic,
		},
	})
}

func testAccChild_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_child", "test")
	r := ChildResource{}
	data.ResourceSequentialTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.ImportStep(),
	})
}

func testAccChild_regressionTest(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_child", "test")
	r := ChildResource{}
	data.ResourceSequentialRegressionTest(t, r, []acceptance.TestStep{
		{Config: r.complete(data)},
	}, "")
}

func testAccChildDataSource_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "data.azurerm_child", "test")
	r := ChildDataSource{}
	data.DataSourceTestInSequence(t, []acceptance.TestStep{
		{
			Config: r.basic(data),
			Check:  check.That(data.ResourceName).Key("mode").HasValue("Standard"),
		},
	})
}
```

- The parent case also runs non-parallel. Each case supplies its own prerequisites: the maps do not promise that `Parent` runs first. An exported `TestAccChild_basic` would also run outside the suite. Changing only its runner to `ResourceTest` would call `t.Parallel()` inside the group.
- For the child identity case, add `-test-sequential -parent-resource parent` to the child's existing generator directive. Check that the generated function is in the parent test package and registered above. The parent flag selects the host package, not a Terraform ID field.
- The lookup creates a child with `mode = "Standard"` during setup. Its [assertion][tests-lookup] targets the data source. A separate release comparison for that lookup uses `data.DataSourceSequentialRegressionTest(t, steps, "")`.
- Unlike `ResourceTest`, this checkout's `ResourceSequentialTest` passes through the supplied steps. When moving an update test, preserve its [plan protection][tests-replacement], for example with `plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionUpdate)` in `ConfigPlanChecks.PreApply` on a known update.

<a name="tests-rolling"></a>

### Rolling release comparisons

Under [TEST-PATTERN-018], compare the same configuration across providers, not two configurations applied by the local build. For an unconstrained resource:

```go
func TestAccExample_regressionTest(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	data.ResourceRegressionTest(t, r, []acceptance.TestStep{
		{Config: r.complete(data)},
	}, "")
}
```

The runner applies the configuration with the release in `version/VERSION`, then repeats it locally without repeating `PreConfig`. It replaces the local step's `ConfigPlanChecks` with a no-replacement check. Supplying `data.ImportStep()` as step two would displace local configuration verification. When only `basic` exists, use `r.basic(data)`. For a data source regression, use `data.DataSourceRegressionTest(t, []acceptance.TestStep{{Config: r.basic(data)}}, "")` with the data source helper and address.

Suppose `complete` now sets `mode`. If only the release lacks that new argument, the framework can skip until the release catches up. Keep the shared builder. If the configuration says `mdoe` and neither schema accepts it, correct the spelling. If the local provider rejects a released argument, investigate the compatibility failure. Neither case is fixed by a skip.

<a name="tests-migrations"></a>

### Pinned state migrations

For [TEST-PATTERN-013], suppose release `4.12.0` was the last to store a lowercase computed `mode` in schema version 0. The example's `basicV0` and `basic` configure the same object without setting `mode`. The old builder avoids an argument introduced later. The example lives in the resource package in `resource_v0_to_v1_test.go`.

```go
// Version 4.12.0 was the last release to store lowercase mode.
// Verify that upgrading the existing object normalizes it without replacement.
func TestAccExample_V0ToV1_4120(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	data.ResourceRegressionTest(t, r, []acceptance.TestStep{
		{
			Config: r.basicV0(data),
			Check:  check.That(data.ResourceName).Key("mode").HasValue("standard"),
		},
		{
			Config: r.basic(data),
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).ExistsInAzure(r),
				check.That(data.ResourceName).Key("mode").HasValue("Standard"),
			),
		},
	}, "4.12.0")
}
```

The pin is illustrative. If an earlier release omitted `mode` and the upgrader has a separate fallback, exercise that path in another test with a verified release and setup that leave the key absent. Two names calling the same setup with the same pin do not prove two paths.

**Import-only history.** Suppose instead that `4.3.2` was the last release whose importer wrote `mode = "legacy"`. Create wrote `"Standard"`, Read preserved the stored value and the upgrader alone converts `"legacy"` to `"Standard"`. The object's name is its import ID. Use the actual release, ID and distinguishing values for the target.

Where configuration-driven transfer is supported, follow the [released transfer][migration-transfer] and [second example][migration-transfer-cdn] for the HCL, but bind `BuildTestData` to the **final** address. `ResourceRegressionAdditionalStepsTest` guards only that address on the local step and runs in parallel, not inside a sequential suite.

```go
// Version 4.3.2 was the last release to store legacy mode on import only.
func TestAccExample_V0ToV1_432(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	id := fmt.Sprintf("acctest-%d", data.RandomInteger)
	target := r.migrationConfig("test", id)
	transfer := fmt.Sprintf(`
removed {
  from = azurerm_example.setup

  lifecycle {
    destroy = false
  }
}

import {
  to = azurerm_example.test
  id = %q
}
`, id)

	data.ResourceRegressionAdditionalStepsTest(t, r, []acceptance.TestStep{
		{
			Config: r.migrationConfig("setup", id),
			Check:  check.That("azurerm_example.setup").Key("id").HasValue(id),
		},
		{
			Config: transfer + target,
			ConfigPlanChecks: resource.ConfigPlanChecks{
				PreApply: []plancheck.PlanCheck{
					plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionNoop),
				},
			},
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).Key("id").HasValue(id),
				check.That(data.ResourceName).Key("mode").HasValue("legacy"),
			),
		},
		{
			Config: target,
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).ExistsInAzure(r),
				check.That(data.ResourceName).Key("id").HasValue(id),
				check.That(data.ResourceName).Key("mode").HasValue("Standard"),
			),
		},
	}, "4.3.2")
}

func (ExampleResource) migrationConfig(label, id string) string {
	return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_example" %q {
  name = %q
}
`, label, id)
}
```

The second released apply forgets `setup` without deleting the object and imports it at the free `test` address. The no-op check rejects an accompanying update that could rewrite `mode`. Trace the saved value into the registered upgrade before local Read. If Read could produce the same result, a final value alone does not prove conversion. An ordinary [import comparison][tests-round-trip] can see `"legacy"` while leaving Create state for the next step. Turning on persistence at an occupied address instead would try to import an already managed object.

<a name="tests-transitions"></a>

### Next-major compatibility

Under [TEST-PATTERN-014], compare the [rename builder][schema-feature-flags] with [whole-surface retirement][migration-removal]. For a rename the compatibility test still runs in both modes, switching only the argument. For retirement, check absence in removal mode and keep the current-mode test while Azure still provisions the object. If provisioning has ended, remove that obsolete scenario.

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

For example, `TestAccExample_basic` uses `r.basic(data)` for the minimum configuration. A separate `TestAccExample_withTags` can use `r.withTags(data)` to exercise optional tags. The helper returns Terraform configuration; the test runs it and checks the result.

<a name="tests-fixtures"></a>

### Config Helper Composition

For `resources/example/resource_test.go`, use `package example_test`. A child in a [parent sequence][tests-sequential] uses the parent's external test package. Suppose the least expensive suitable tier is `Basic` and the password must contain mixed case, digits and punctuation. The template supplies the provider and group, not another copy of the target.

```go
func (r ExampleResource) withPassword(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_example" "test" {
  name                = "acctest-%d"
  resource_group_name = azurerm_resource_group.test.name
  sku                 = "Basic"
  password            = "Example-Only-37!"
}
`, r.template(data), data.RandomInteger)
}
```

If only `Standard` supports the feature under test, use that tier. A verified provisioning-time advantage can also justify it. The password is synthetic; a scenario testing generation instead supplies the generated result. Under [TEST-PATTERN-007], `r.template(data)` above needs no local. In the migration example `target` does: both the transfer and local step consume exactly the same configuration.

### Embedded Terraform Formatting

Under [TEST-PATTERN-010], the Go tab before `return` is outside the string. Inside the Terraform block, `tags` is indented two spaces and `environment` four.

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

<a name="tests-identity"></a>

### Generated Resource Identity tests

Under [TEST-PATTERN-019], compare the runtime keys with what the test generator can infer from the file containing the directive. For example, a split package with `SubscriptionId`, `ResourceGroupName` and `ExampleName` in its default ID can use this directive below the imports in `resource.go`:

```go
//go:generate go run ../../../../tools/generator-tests resourceidentity

func (r Resource) Identity() resourceids.ResourceId {
	return &example.ExampleId{}
}
```

The current generator reads that file, not the entire resource package. It infers the subscription check and comparisons against `resource_group_name` and `name`. Returning `new(example.ExampleId)` gives Go a pointer but does not match the generator's syntax. For an untyped resource, the corresponding anchor is `pluginsdk.GenerateIdentitySchema(&example.ExampleId{})`.

Choose the directive for the actual schema. These are alternatives, not extra generation passes:

| Situation | Example arguments after `resourceidentity` |
| --- | --- |
| Identity `name` corresponds to resource attribute `item_name` | `-properties "resource_group_name,name:item_name"` (subscription checked by default) |
| No subscription segment and all other keys inferred correctly | `-no-subscription-id` |
| Identity contains a fixed `kind` of `standard`, with group and name coming directly from state | `-properties "resource_group_name,name" -known-values "kind:standard"` (subscription checked by default) |
| Child has its own `name` but parent fields are contained in a resource ID | `-properties "name" -compare-values "subscription_id:parent_id,resource_group_name:parent_id,parent_name:parent_id"` |
| Virtual identity inherited entirely from `parent_id`, with tests hosted by the parent | `-parent-id parent_id -test-sequential -parent-resource parent` |

`-parent-id` identifies a schema attribute. `-parent-resource` selects a [suite package][tests-sequential]. Neither implies the other. Check the generated keys against the actual identity schema. For example, a default ID ending in `Slot` can produce an inferred `name` where the runtime exposes `slot`. If `tenant` is the only other key and state stores the slot as `slot_number`, use `-no-subscription-id -properties "tenant,slot:slot_number"`. Supplying only the renamed field would drop the direct `tenant` check.

For authoring in the example package, `go generate -run 'generator-tests resourceidentity' resource.go` targets the directive. Inspect both the source (the tool can rewrite flags) and generated test. Look for the canonical helper, the configuration it actually calls, checks for every identity value, `ImportBlockWithResourceIdentityStep` and `ImportBlockWithIDStep`. The current `ResourceIdentityTest` runner gates on Terraform 1.12. Its import steps do not replace ordinary lifecycle coverage or prove that Create wrote identity before Read.

<a name="tests-helpers"></a>

### Helper Struct Naming

Suppose generation for `azurerm_example_frontdoor` emits `r := ExampleFrontdoorResource{}` but the handwritten tests declare `ExampleFrontDoorResource`. Under [TEST-PATTERN-008], rename the handwritten type, receivers and constructors, including List uses, to `ExampleFrontdoorResource`. Regenerate narrowly and confirm a second run leaves the output unchanged. In review compare those names without running generation. An alias could hide the mismatch at compile time. An established helper already used consistently needs no cosmetic rename. A new lookup of the same name has its own `ExampleFrontdoorDataSource`.

<a name="tests-unit"></a>

### Go Testing Patterns

Under [TEST-WF-006] and [TEST-PATTERN-005] in the [testing contract](../../contracts/testing.md), start with the behavior, not an assertion library.

| Change | What would the test prove? |
| --- | --- |
| A field uses `validation.StringInSlice(...)` or nested `validation.All(...)` and `validation.Any(...)` | Checking the SDK error text or inspecting the schema would only repeat the implementation. Keep the helpers inline without a dedicated test. |
| A short inline check parses one field | The closure alone is not a reason to extract a helper or demand a test. If a formerly valid configuration was rejected, exercise that configuration in the affected Terraform scenario. |
| A service validator parses ranges and compares endpoints | A formatting check alone cannot detect reversed endpoints. Test the provider's ordering decision directly. |
| A rule depends on another argument at plan time | Exercise the [invalid combination][tests-diff] through Terraform, not a unit test of either field in isolation. |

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

The example uses the package's ordinary Go test style. For a provider-defined function, [TEST-WF-005] instead exercises the function through `resource.UnitTest`. For Azure lifecycle behavior, use the [acceptance harness][tests-round-trip], not a mocked client replaying fixed API bodies.

---

<a name="tests-patterns"></a>

## Essential Test Patterns

**Expected value after apply:** In the [mode example][tests-round-trip], `r.premium(data)` configures `mode = "Premium"`. Check the computed result on the apply step and keep the separate import comparison.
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

For duplicate creation, use the [requiresImport test and configuration builder][tests-requires-import] rather than an import round trip.

### **Azure Testing Best Practices**
- Be aware that acceptance tests create real Azure resources
- Ensure Azure credentials are properly configured when needed
- Consider costs and cleanup requirements for acceptance tests
- Unit tests are safe and can be run without Azure resources

**These practices help maintain awareness of Azure resource implications while enabling effective testing workflows.**

---

<a name="tests-diff"></a>

## CustomizeDiff Testing

Suppose the provider requires `configuration` when `enabled` is true, even though Azure accepts omission. The [single-field validator][tests-unit] cannot prove that plan decision. Under [TEST-PATTERN-006], start with an otherwise valid configuration, enable the feature and omit only `configuration`. Match the field and constraint so an unrelated error fails the test.

```go
func TestAccExample_customizeDiffValidation(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}

	data.ResourceTest(t, r, []acceptance.TestStep{
		{
			Config:      r.enabledWithoutConfiguration(data),
			ExpectError: regexp.MustCompile("`configuration` is required when `enabled` is `true`"),
		},
	})
}
```

Credit `basic` when disabled without configuration and `complete` when enabled with it. Add uncovered boundaries, including [verified service constraints][azure-diff] such as a SKU or API-version restriction. If a [diff callback][impl-diff-imports] also forces replacement, check the [planned action][tests-replacement], not just a successful apply.

<a name="tests-feature-flags"></a>

### Provider Feature-Flagged CRUD Branch Coverage

Under [TEST-PATTERN-011], start with what changed. A new resource using the standard overwrite guard still needs its applicable [duplicate Create test][tests-requires-import], not a separate overwrite scenario just for using the guard. A successful Create followed by import looks the same whether the early-ID callback ran or only the completion write ran.

**New setting: provider configuration.** Suppose `example.recover_soft_deleted` preserves automatic recovery by default. Extend the omitted, enabled and disabled cases in `TestExpandFeatures` and the service table. This focused service example shows why explicit `false` matters:

```go
// An omitted recovery setting must preserve automatic recovery without overriding explicit false.
func TestExpandFeaturesExample(t *testing.T) {
	for _, tc := range []struct {
		block map[string]any
		want  bool
	}{
		{map[string]any{}, true},
		{map[string]any{"recover_soft_deleted": true}, true},
		{map[string]any{"recover_soft_deleted": false}, false},
	} {
		input := []any{map[string]any{"example": []any{tc.block}}}
		if got := expandFeatures(input).Example.RecoverSoftDeleted; got != tc.want {
			t.Errorf("recovery for %v: got %t, want %t", tc.block, got, tc.want)
		}
	}
}
```

In the Framework configuration test, extend the existing service object in `defaultFeaturesList` with `"recover_soft_deleted": basetypes.NewBoolNull()`. After `Load`, check the effective default alongside the other service settings:

```go
if !client.Features.Example.RecoverSoftDeleted {
	t.Error("expected automatic recovery when the setting is omitted")
}
```

**Resource behavior through lifecycle steps.** Neither configuration check proves recovery. Here `recoveryDisabled` sets `recover_soft_deleted = false`. `softDelete` removes only the child from configuration while retaining its parent and disabling purge. Reusing the same name and parent now exercises the refusal instead of automatic recovery:

```go
func TestAccExample_recoveryDisabled(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.recoveryDisabled, r),
		data.ImportStep(),
		{Config: r.softDelete(data)},
		{
			Config:      r.recoveryDisabled(data),
			ExpectError: regexp.MustCompile("cannot recover the soft-deleted item while recovery is disabled"),
		},
	})
}
```

Use the actual provider diagnostic. Applying `recoveryDisabled` to a fresh name alone would succeed in either mode. In this example, deleting the test-owned parent also removes retained children. Verify that behavior for the service or provide separate [cleanup][tests-cleanup].

**Overwrite through an established retry.** Suppose a service reports a specific execution failure after creating the child. In this scenario the child is known to remain in Azure, the first apply saves no child ID, and the test-owned parent covers cleanup even if the retry fails. `retryWithOverwrite` keeps the same address, parent and name, fixes the command and sets `skip_import_check_on_create_and_allow_overwriting_existing_resources = true`. Without overwrite, Create would return an import conflict.

```go
func TestAccExample_retryWithOverwrite(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		{
			Config:      r.failingCommand(data),
			ExpectError: regexp.MustCompile("failed to execute command"),
		},
		data.ApplyStep(r.retryWithOverwrite, r),
		data.ImportStep(),
	})
}
```

If the first request was rejected before creation, the retry could succeed without overwrite. If Terraform already tracks the object, trace the planned action before counting the retry as Create coverage. Do not introduce a failure just to exercise an unchanged feature.

<a name="tests-client-setup"></a>

#### Direct client setup

When a prerequisite supplies the parent ID, create a test-owned child outside Terraform with a distinguishable initial value. Apply the configuration against that same child and check the changed field. Trace cleanup even if adoption fails.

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

**Troubleshooting callback failures** (see [TEST-PATTERN-012] in the [testing contract](../../contracts/testing.md)):

- **Missing deadline:** In the [client setup example][tests-client-setup], `client.CreateOrUpdateThenPoll(ctx, id, payload)` would pass the unbounded callback context through if the provider did not supply a deadline. Passing `pollCtx` instead adds a deadline without losing parent cancellation or extending an earlier deadline.
- **Subscription quota exhausted:** A longer timeout does not free capacity. When tests compete for the same quota, use a [shared sequential suite][tests-sequential]. `-parallel=1` affects one test binary and `-p=1` limits packages for one invocation. Neither changes suite ownership or coordinates independent jobs.

Unlike [duplicate Create][tests-requires-import], an overwrite test expects the second operation to succeed. Keep one managed owner for the target.

<a name="tests-replacement"></a>

### Replacement checks

Compare the [field removal test][schema-removal] with the [in-place update][tests-in-place] under [TEST-PATTERN-002]:

- `ResourceTest` replaces `ConfigPlanChecks` on configured, non-plan-only steps with a guard against replacement of `data.ResourceName`. Adding a positive replacement check to that step does not override the runner.
- `ResourceTestIgnoreRecreate` preserves the supplied checks for the whole test and retains destroy verification. The runner permits replacement; the `PreApply` check on the transition requires it. In a mixed test, use `ResourceActionUpdate` for a step expected to update the object in place.
- On an apply step, `ExpectNonEmptyPlan` expects changes in the follow-up refresh plan, not replacement in the original plan. That can be appropriate after a deliberate out-of-band deletion, not as proof of replacement. A `PlanOnly` step cannot use `PreApply`.

---

## Acceptance Testing Patterns

<a name="tests-basic"></a>

### Basic Resource Test

In the [basic existence and import example][tests-round-trip], `r.basic(data)` supplies only required arguments and blocks ([TEST-PATTERN-001]). For example, if only `name` and `location` are required, omit optional `tags` and leave `mode` unset even if its default is known. The test can still assert the default.

Suppose the resource requires `name` and exactly one of `content` or `source_url`. `description` is optional. A required choice is not an optional feature. The prerequisite configuration returned by `r.template(data)` is separate from the resource under test.

```go
func (r DocumentResource) basic(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_document" "test" {
  name    = "acctest-%d"
  content = "example"
}
`, r.template(data), data.RandomInteger)
}
```

If an extra block is required only when opting into `Premium`, leave both the mode and block out of `basic`. A sibling setting `Premium` does not establish a requirement here.

<a name="tests-complete"></a>

### Complete Create and equivalent coverage

For the same document, the other source selects a different Create path. Here `r.template(data)` provides a reachable, test-owned source. Add the compatible optional description without also setting `content` ([TEST-PATTERN-003]).

```go
func TestAccDocument_complete(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_document", "test")
	r := DocumentResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.complete, r),
		data.ImportStep(),
	})
}

func (r DocumentResource) complete(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_document" "test" {
  name        = "acctest-%d"
  source_url  = azurerm_document_source.test.url
  description = "initial"
}
`, r.template(data), data.RandomInteger)
}
```

Alternatively, suppose an existing test starts with the same full configuration and `r.updated` changes only the mutable description. The first apply proves complete Create, the second proves Update. Do not add the standalone test above as well.

```go
func TestAccDocument_update(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_document", "test")
	r := DocumentResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.complete, r),
		data.ImportStep(),
		data.ApplyStep(r.updated, r),
		data.ImportStep(),
	})
}
```

By contrast, if an in-place transition starts with `basic` and only reaches `complete` on Update, the initial Create never receives the full configuration. The [rolling comparison][tests-rolling] using `r.complete` is not a substitute either.

<a name="tests-in-place"></a>

### Verifying an in-place Update

**Ordinary change.** In the [document test][tests-complete], `r.complete` sets `description = "initial"`. Here is `r.updated` for that test. The source URL is stable, the description is mutable and Terraform plans the new value on the existing document.

```go
func (r DocumentResource) updated(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_document" "test" {
  name        = "acctest-%d"
  source_url  = azurerm_document_source.test.url
  description = "revised"
}
`, r.template(data), data.RandomInteger)
}
```

Under [TEST-WF-002] and [TEST-PATTERN-002], the ordinary `ResourceTest` sequence above is sufficient. Its guard rules out replacement; the change from `initial` to `revised` is what exercises Update. Existence and import can also pass when nothing changes.

| Variation | What the test exercises |
| --- | --- |
| Both builders emit `initial`, but a tag changes on the source without changing its URL | Only the prerequisite changes. Correct the document input, not the plan check. |
| Both configurations use `lifecycle { ignore_changes = [description] }` | Terraform retains `initial`. Use a configuration without that exclusion to exercise the description change. |
| The description is ignored but a mutable tag on the document changes | The document updates, but only the tag change is covered. Even a positive Update check would pass. |
| Both changes are planned on the document and verified by the ordinary lifecycle checks | Credit both together. No separate test per field is needed. |

**Mixed actions.** Suppose the same test also checks replacement when only the document name changes. `r.renamed` keeps the revised description and source. Use this sequence **instead of** the ordinary one. The [runner][tests-replacement] permits replacement throughout, so check each transition before apply:

```go
update := data.ApplyStep(r.updated, r)
update.ConfigPlanChecks = resource.ConfigPlanChecks{
	PreApply: []plancheck.PlanCheck{
		plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionUpdate),
	},
}
replace := data.ApplyStep(r.renamed, r)
replace.ConfigPlanChecks = resource.ConfigPlanChecks{
	PreApply: []plancheck.PlanCheck{
		plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace),
	},
}
data.ResourceTestIgnoreRecreate(t, r, []acceptance.TestStep{
	data.ApplyStep(r.complete, r),
	data.ImportStep(),
	update,
	data.ImportStep(),
	replace,
	data.ImportStep(),
})
```

Putting these checks on ordinary `ResourceTest` steps would overwrite both with the no-replacement guard. For a [sequential suite][tests-sequential], keep its non-parallel runner and supply the action checks on the steps it preserves.

<a name="tests-update"></a>

### Focused Update test for a promised reset

Use the **reset** case in the [Optional + Computed example][schema-optional-computed] under [TEST-PATTERN-002]. The [configuration helpers][schema-helpers] keep the address, name and tier fixed. The first `basic` checks the Create default. `Enhanced` to `Premium` checks an explicit update. Returning to `basic` removes only `mode` and checks that the provider restores `Standard`.

If the plan instead retains `Premium`, refresh and import can agree and the next plan can be empty. The final `HasValue` catches the failed reset. For intentional retention, expect `Premium` instead. Use `DoesNotExist()` only when the key should actually disappear from state.

```go
func TestAccResource_modeUpdate(t *testing.T) {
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
            Config: r.withMode(data, "Enhanced"),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Enhanced"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withMode(data, "Premium"),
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

<a name="tests-write-only"></a>

### Write-only rotation and source switching

Under [TEST-PATTERN-017] in the [testing contract](../../contracts/testing.md), compare the generated inputs for the [two-source schema][schema-write-only]. Here `r.ordinary(data)` sets `password` only. `r.writeOnly(data, secret, version)` instead uses `acceptance.WriteOnlyKeyVaultSecretTemplate(data, secret)` with `azurerm_resource_group.test` supplied by the surrounding configuration. For version `1` its target resource contains these arguments:

```hcl
  password_wo         = ephemeral.azurerm_key_vault_secret.test.value
  password_wo_version = 1
```

Only the synthetic secret and the version change during rotation. The reference, target address, name and other replacement inputs stay fixed.

Use each of these `steps` slices in a separate [Terraform 1.11-gated case][tests-runners]. In this example Azure cannot return the ordinary password on import and the version is local to Terraform. No other comparable attributes share the ignored prefixes. Adapt the [import exclusions][tests-round-trip] to the actual resource.

**Create and rotate.** Changing the ephemeral input without changing the version would not exercise the update.

```go
steps := []resource.TestStep{
    {
        Config: r.writeOnly(data, first, 1),
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("1"),
        ),
    },
    data.ImportStep("password_wo_version"),
    {
        Config:           r.writeOnly(data, second, 2),
        ConfigPlanChecks: update,
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("2"),
        ),
    },
    data.ImportStep("password_wo_version"),
}
```

**Switch both ways.** The last apply explicitly restores the ordinary input. A `basic` helper that omits an optional password would not test this path.

```go
steps := []resource.TestStep{
    {
        Config: r.ordinary(data),
        Check:  check.That(data.ResourceName).ExistsInAzure(r),
    },
    data.ImportStep("password"),
    {
        Config:           r.writeOnly(data, second, 1),
        ConfigPlanChecks: update,
        Check: acceptance.ComposeTestCheckFunc(
            check.That(data.ResourceName).ExistsInAzure(r),
            check.That(data.ResourceName).Key("password_wo_version").HasValue("1"),
        ),
    },
    data.ImportStep("password_wo_version"),
    {
        Config:           r.ordinary(data),
        ConfigPlanChecks: update,
        Check:            check.That(data.ResourceName).ExistsInAzure(r),
    },
    data.ImportStep("password"),
}
```

Here `first` and `second` are distinct test values. The hand-built runner does not install the `ResourceTest` replacement guard. Define `update` before each slice to check the action on the resource under test, not the secret used for setup:

```go
update := resource.ConfigPlanChecks{
    PreApply: []plancheck.PlanCheck{
        plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionUpdate),
    },
}
```

An update plan and a saved trigger do not prove the service received the new value. For example, if the service exposes a revision that changes only on rotation, compare that revision rather than asserting a secret in state.

<a name="tests-requires-import"></a>

### Duplicate Create requires import

Under [TEST-PATTERN-004], suppose Create checks for an existing child by parent ID and name. Here `r.basic(data)` configures `azurerm_child.test` with those two arguments and leaves overwrite disabled. `ApplyStep` checks that address in Azure. The second configuration keeps it and adds `azurerm_child.import`:

```go
func TestAccChild_requiresImport(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_child", "test")
	r := ChildResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.RequiresImportErrorStep(r.requiresImport),
	})
}

func (r ChildResource) requiresImport(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_child" "import" {
  name      = azurerm_child.test.name
  parent_id = azurerm_child.test.parent_id
}
`, r.basic(data))
}
```

The matcher checks the diagnostic and Terraform type, not the Azure ID. Reusing just the name under a different parent would test another child. The label `import` has no special meaning. This explicit second step is equivalent and also works with a builder that needs additional arguments:

```go
data.ResourceTest(t, r, []acceptance.TestStep{
	data.ApplyStep(r.basic, r),
	{
		Config:      r.requiresImport(data),
		ExpectError: acceptance.RequiresImportError(data.ResourceType),
	},
})
```

**Association conflict.** Suppose Create rejects any existing binding on the parent and returns `tf.ImportAsExistsAssociationError`. The parent identifies the occupied binding. Here the builder also reuses the linked ID to supply a valid input. If Create instead returns the ordinary resource diagnostic, use the ordinary matcher even for a type named `association`.

```go
func TestAccBinding_requiresImport(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_binding", "test")
	r := BindingResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.RequiresImportAssociationErrorStep(r.requiresImport),
	})
}

func (r BindingResource) requiresImport(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_binding" "duplicate" {
  parent_id = azurerm_binding.test.parent_id
  linked_id = azurerm_binding.test.linked_id
}
`, r.basic(data))
}
```

---

## Data Source Testing Patterns

<a name="tests-lookup"></a>

### Data source lookup and state

The managed resource supplies the test data. The data source is the object being checked ([TEST-PATTERN-009] and [TEST-PATTERN-015]). `BuildTestData` joins the supplied type and label with a dot. Without `data.`, a test can pass by reading the managed resource when both blocks share a type and label. An existing helper that adds `data.` before the assertion already checks the right address.

Suppose `complete(data)` configures the primary location and one endpoint named `primary`. The lookup needs only `name` and `resource_group_name`. It normalizes the location and returns `endpoints` as a list of objects. Leave the optional endpoint filter out of `basic`: filtering to `primary` could hide a defect in the unfiltered query. Exercise the filter separately with distinguishable results. If the lookup instead requires either a full ID or the name and group together, one valid alternative satisfies the minimum.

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

**Which wrong result would fail?** Suppose the lookup selects one child. The setup resource `azurerm_child.test` has a known ID and mode `Premium`. The service generates a nonempty `revision` whose value cannot be predicted.

```go
lookup := check.That(data.ResourceName)
child := check.That("azurerm_child.test")
checkResult := acceptance.ComposeTestCheckFunc(
	lookup.Key("id").MatchesOtherKey(child.Key("id")),
	lookup.Key("mode").HasValue("Premium"),
	lookup.Key("revision").Exists(),
)
```

Use `Check: checkResult` on the lookup step. An echoed `name` and a nonempty ID could both pass for a namesake in another parent. Comparing IDs works here because the child is the result. It would be wrong for a collection identified by its parent. If both sides of a comparison can omit `revision`, equality alone can pass with neither populated.

**Unordered members.** Another lookup returns exactly `blue` and `red` in `names`. Its state contains no sensitive values. Here `resource` is `github.com/hashicorp/terraform-plugin-testing/helper/resource`. Its wildcard helper can print state on failure.

```go
checkNames := acceptance.ComposeTestCheckFunc(
	check.That(data.ResourceName).Key("names.#").HasValue("2"),
	resource.TestCheckTypeSetElemAttr(data.ResourceName, "names.*", "blue"),
	resource.TestCheckTypeSetElemAttr(data.ResourceName, "names.*", "red"),
)
```

The count alone proves cardinality, but `blue` and `green` would also pass. Both membership checks accept reversed order. `Exists()` on the count accepts `"0"` and cannot prove a nonempty result.

**Empty list.** `Key("names.#").HasValue("0")` accepts an elided count. Verify the schema path because even a typo such as `name.#` could pass. When the lookup promises `[]` rather than `null` and the distinction survives into Terraform state, check the list itself on the successful step:

```go
empty := acceptance.TestStep{
	Config: r.noMatches(data),
	ConfigStateChecks: []statecheck.StateCheck{
		statecheck.ExpectKnownValue(data.ResourceName, tfjsonpath.New("names"), knownvalue.ListSizeExact(0)),
	},
}
```

**Expected failure.** Here `r.ambiguous(data)` creates two distinct children with the same display name and queries that name without a unique selector. Match the diagnostic from the [single-result lookup][impl-data-source-selection], not just any error:

```go
step := acceptance.TestStep{
	Config:      r.ambiguous(data),
	ExpectError: regexp.MustCompile("multiple children match `display_name`"),
}
```

---

## Test Organization and Structure

### Acceptance Test File Structure
- **Test function placement**: Test functions should be placed before the `Exists` function in the test file
- **Helper function placement**: Test configuration helper functions should be placed after the `Exists` function
- **No duplicate functions**: Remove any duplicate or old test functions to maintain clean file structure
- **Consistent ordering**: Place tests in logical order (basic, update, requires import, other scenarios)

<a name="tests-scenarios"></a>

### Selecting managed-resource scenarios

Apply [TEST-WF-002] to each scenario, not the file name or number of functions. For example:

| Verified inputs and behavior | Decision |
| --- | --- |
| Only `name` and `parent_id`, both required and replacement-only | The [minimum Create][tests-basic] is already maximal. No separate `complete` or in-place `update`. Keep [duplicate creation][tests-requires-import] and [import verification][tests-round-trip] when applicable. |
| Add an optional replacement-only `scope_id` | Exercise the explicit scope in [complete Create][tests-complete]. There is still no in-place transition. |
| A required `display_name` is mutable and there are no optional inputs or alternative paths | No broader Create. Change the required value at the same address in an [update][tests-in-place] test. |
| An existing resource gains a tier-specific `Optional` + `Computed` reset | Add the [focused reset scenario][tests-update] if uncovered. If only one non-default value is valid, go directly from that value to omission. |
| Create always edits the policy supplied by the parent; the policy can be imported | No duplicate-create rejection to exercise. Keep the apply and import pair below. |
| A developer reports a service constraint but it is unclear which inputs can coexist | Identify the unresolved combination. Ask before generating it; do not infer either compatibility or an exemption in review. |

For the always-present policy, a minimal lifecycle case still exercises import:

```go
func TestAccPolicy_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_policy", "test")
	r := PolicyResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.ImportStep(),
	})
}
```

**Independently managed membership.** Suppose `r.basic` attaches `blue` to a parent already linked to `red`. The parent has no Terraform membership field. The association's `Exists` helper parses the parent ID and member key from the association ID, calls the Azure parent GET and looks for `blue` in the complete response list. A response containing only `red` fails the check even though both endpoints exist. If `r.renameParent` changes only the parent display name, the following tests preservation, not an Update of the link:

```go
data.ResourceTest(t, r, []acceptance.TestStep{
	data.ApplyStep(r.basic, r),
	data.ImportStep(),
	data.ApplyStep(r.renameParent, r),
	data.ImportStep(),
})
```

**Validation-only Create.** By contrast, suppose the parent creates the links and association Create only validates them. There is no duplicate write or conflict to exercise here. Its importer and Read only verify the parent; neither can reconstruct any configured links by design. Keep the Azure existence check even though there is no meaningful import comparison. A parent-only lookup is not proof of individual membership. Missing [optional prerequisites][tests-precheck] are not a reason to drop import verification or suppress a lint check.

```go
func TestAccLink_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_link", "test")
	r := LinkResource{}

	data.ResourceTest(t, r, []acceptance.TestStep{
		{ // azignore:AZT012 - the importer and Read verify only the parent and cannot reconstruct the links
			Config: r.basic(data),
			Check:  check.That(data.ResourceName).ExistsInAzure(r),
		},
	})
}
```

**Avoid Excessive Test Cases:**
- Multiple basic tests with minor variations
- Separate tests for each individual field
- Redundant validation tests that do not add value
- Over-testing obvious functionality

<a name="tests-detach"></a>

#### Verifying independent detachment or configuration reset

Under [TEST-PATTERN-002], use an ordinary apply to remove only the resource at the root address `data.ResourceName`. `Destroy: true` would tear down the parent and pass the **old** state to `Check`. The two examples below share the same steps. In each, `r.withoutStandalone` keeps the parent and unrelated configuration unchanged.

**Detachment.** Remove only the `blue` association while both endpoints stay configured. Here `r.memberKeys` uses the supplied client and parent ID to read the complete, case-sensitive Azure membership list. It returns an error on a missing parent, failed GET or incomplete response. The parent has no membership attribute in Terraform.

```go
const parent = "azurerm_example_parent.test"
var parentID string

checkParent := func(afterRemoval bool) acceptance.ClientCheckFunc {
	return func(ctx context.Context, client sdk.ClientProvider, state *pluginsdk.InstanceState) error {
		if state == nil || state.ID == "" {
			return fmt.Errorf("missing parent ID in state")
		}
		if !afterRemoval {
			parentID = state.ID
		} else if state.ID != parentID {
			return fmt.Errorf("parent ID changed during detachment")
		}
		keys, err := r.memberKeys(ctx, client, state.ID)
		if err != nil {
			return fmt.Errorf("reading parent memberships: %+v", err)
		}
		if !slices.Contains(keys, "red") {
			return fmt.Errorf("missing unrelated membership `red`")
		}
		if afterRemoval && slices.Contains(keys, "blue") {
			return fmt.Errorf("membership `blue` still exists in Azure")
		}
		return nil
	}
}

data.ResourceTest(t, r, []acceptance.TestStep{
	{
		Config: r.basic(data),
		Check: acceptance.ComposeTestCheckFunc(
			check.That(data.ResourceName).ExistsInAzure(r),
			data.CheckWithClientForResource(checkParent(false), parent),
		),
	},
	data.ImportStep(),
	{ // azignore:AZT012 - the standalone resource is no longer configured
		Config: r.withoutStandalone(data),
		Check: acceptance.ComposeTestCheckFunc(
			func(s *pluginsdk.State) error {
				if _, ok := s.RootModule().Resources[data.ResourceName]; ok {
					return fmt.Errorf("resource %s still exists in state", data.ResourceName)
				}
				return nil
			},
			data.CheckWithClientForResource(checkParent(true), parent),
		),
	},
})
```

The first `ExistsInAzure` checks `blue`. After removal, the association address is unavailable for a client lookup, so the second check uses the surviving parent. For an independently addressable binding, retain its ID before removal and verify its absence at the binding endpoint instead of searching a parent list. A non-empty plan alone proves neither outcome.

**Configuration reset.** Now `data.ResourceName` identifies an importable settings resource. Its `basic` configuration sets mode to `Custom` and retention to 60 days. Removing it restores mode `Standard` and inheritance from the parent's 30-day policy. The parent also has an unrelated `Premium` tier. Keep the steps and parent ID capture above, replacing `checkParent` with this callback. Here `r.readSettings` reads the same built-in object on the supplied Azure parent and returns an error for a failed lookup, missing object or incomplete response.

```go
checkParent := func(afterRemoval bool) acceptance.ClientCheckFunc {
	return func(ctx context.Context, client sdk.ClientProvider, state *pluginsdk.InstanceState) error {
		if state == nil || state.ID == "" {
			return fmt.Errorf("missing parent ID in state")
		}
		if !afterRemoval {
			parentID = state.ID
		} else if state.ID != parentID {
			return fmt.Errorf("parent ID changed during reset")
		}
		settings, err := r.readSettings(ctx, client, state.ID)
		if err != nil {
			return fmt.Errorf("reading settings: %+v", err)
		}
		if settings.Tier != "Premium" {
			return fmt.Errorf("expected unrelated tier `Premium`")
		}
		if !afterRemoval {
			if settings.Mode != "Custom" || settings.Days != 60 || settings.Inherited {
				return fmt.Errorf("expected `Custom` mode and explicit 60-day retention")
			}
			return nil
		}
		if settings.Mode != "Standard" || settings.Days != 30 || !settings.Inherited {
			return fmt.Errorf("expected `Standard` mode and inherited 30-day retention")
		}
		return nil
	}
}
```

An explicit 30-day override would match today but would not follow a later parent change. Here Azure reports inheritance directly. Where only the effective value is observable, a subsequent parent policy change can distinguish inheritance from a fixed value if the service supports it. Removing only an argument while the settings resource stays configured exercises Update, not this Delete.

<a name="tests-precheck"></a>

### Shared and scenario-specific prerequisites

Under [TEST-WF-002A], both tests below look up a shared DNS zone. Only the certificate case also consumes a supplied subdomain and certificate. Without those two settings the basic case can still run. Neither test checks global authentication or locations.

```go
func TestAccDomain_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_domain", "test")
	r := DomainResource{}
	r.preCheck(t)

	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.ImportStep(),
	})
}

func TestAccDomain_withCertificate(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_domain", "test")
	r := DomainResource{}
	r.preCheckUserManagedCertificate(t)

	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.withCertificate, r),
		data.ImportStep(),
	})
}

func (r DomainResource) preCheck(t *testing.T) {
	if os.Getenv("ARM_TEST_DATA_RESOURCE_GROUP") == "" {
		t.Skip("`ARM_TEST_DATA_RESOURCE_GROUP` is required for the shared DNS zone")
	}
	if os.Getenv("ARM_TEST_DNS_ZONE") == "" {
		t.Skip("`ARM_TEST_DNS_ZONE` is required for the shared DNS zone")
	}
}

func (r DomainResource) preCheckUserManagedCertificate(t *testing.T) {
	r.preCheck(t)
	if os.Getenv("ARM_TEST_DNS_SUBDOMAIN_NAME") == "" {
		t.Skip("`ARM_TEST_DNS_SUBDOMAIN_NAME` is required for the certificate test")
	}
	if os.Getenv("ARM_TEST_DNS_CERTIFICATE") == "" {
		t.Skip("`ARM_TEST_DNS_CERTIFICATE` is required for the certificate test")
	}
}
```

These checks establish that the test has its inputs, not that the zone exists or is accessible. The Terraform lookup checks that later. If the test instead provisions its own zone, it needs no external zone settings.

The prerequisite need not identify a remote object. For example, a registration test can depend on account details supplied by the environment. If its constructor already loaded the settings, the receiver checks the same fields the configuration consumes:

```go
func (r RegistrationResource) preCheck(t *testing.T) {
	if r.contactEmail == "" {
		t.Skip("the registration test requires a contact email")
	}
}
```

When changing an unrelated assertion in an older test, leave a working `r.preCheck(t, true)` or shared package helper alone. For a new helper, use the two receiver methods above when the scenarios have different requirements.

<a name="tests-consistency"></a>

### Cross-Implementation Consistency Requirements

Compare outcomes for [shared and variant-specific behavior][impl-variants]. Under [TEST-WF-001] and [TEST-PATTERN-006], target changed behavior not already covered.

For example, if only one variant supports `Premium`, test its conditional requirement there. On a variant that rejects `Premium` outright, the same configuration would exercise the tier validator, not the conditional requirement.

---

## Azure-Specific Testing Guidelines

<a name="tests-existence"></a>

### Resource Existence Checks

The [basic test][tests-round-trip] passes `r` to `ExistsInAzure`. Whether the managed resource is typed or untyped, the harness calls the same `Exists` method on that test helper ([TEST-PATTERN-001]). It supplies a deadline and the resource's primary Terraform state.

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

<a name="tests-cleanup"></a>

### Azure Test Cleanup Issues

Use [TEST-PATTERN-016] in the [testing contract](../../contracts/testing.md) to separate Terraform destroy from the check that follows it.

**Ordinary teardown.** The [basic resource test][tests-round-trip] ends after import. With nonempty state the framework attempts destroy, then `ResourceTest` checks the tested object using its pre-destroy state and `Exists`. No manual Delete call is missing. In the [lookup example][tests-lookup], Terraform destroys the managed setup, not the object merely read by the data source.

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

Here the original object alone stores `data.RandomString` as a recovery marker. The recovery configuration does not supply it, and Read exposes it as `recovery_id`. Mere existence would also pass after a fresh creation. Check the service's actual recovery signal and what happens if the test stops before recovery. The [upstream recovery scenario][secret-recovery-test] illustrates the destroy and reapply sequence.

**Exceptional cleanup.** A callback creates a child outside state. If deleting the managed parent also removes that child, identify where that behavior is established. If the parent only detaches the child, the test needs another cleanup path. An existence check on the parent cannot distinguish those outcomes. Conversely, if Delete deliberately leaves a built-in policy in place, skipping the policy's absence check can be correct without skipping Terraform destroy.

**Failure triage.** A post-test warning may mean destroy failed or the absence check failed after destroy. Inspect the underlying error before a rerun ([TEST-RUN-001]). For example, a service may already default to purge on deletion but prohibit purging protected objects. Setting the flag to `true` again cannot fix that failure.

---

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

<!-- Contract Rule References -->

[IMPL-WF-004A]: ../../rules/implementation/IMPL-WF-004A.md#impl-wf-004a
[TEST-PATTERN-001]: ../../contracts/testing.md#test-pattern-001
[TEST-PATTERN-002]: ../../contracts/testing.md#test-pattern-002
[TEST-PATTERN-003]: ../../contracts/testing.md#test-pattern-003
[TEST-PATTERN-004]: ../../contracts/testing.md#test-pattern-004
[TEST-PATTERN-005]: ../../contracts/testing.md#test-pattern-005
[TEST-PATTERN-006]: ../../contracts/testing.md#test-pattern-006
[TEST-PATTERN-007]: ../../contracts/testing.md#test-pattern-007
[TEST-PATTERN-008]: ../../contracts/testing.md#test-pattern-008
[TEST-PATTERN-009]: ../../contracts/testing.md#test-pattern-009
[TEST-PATTERN-010]: ../../contracts/testing.md#test-pattern-010
[TEST-PATTERN-011]: ../../contracts/testing.md#test-pattern-011
[TEST-PATTERN-012]: ../../contracts/testing.md#test-pattern-012
[TEST-PATTERN-013]: ../../contracts/testing.md#test-pattern-013
[TEST-PATTERN-014]: ../../contracts/testing.md#test-pattern-014
[TEST-PATTERN-015]: ../../contracts/testing.md#test-pattern-015
[TEST-PATTERN-016]: ../../contracts/testing.md#test-pattern-016
[TEST-PATTERN-017]: ../../contracts/testing.md#test-pattern-017
[TEST-PATTERN-018]: ../../contracts/testing.md#test-pattern-018
[TEST-PATTERN-019]: ../../contracts/testing.md#test-pattern-019
[TEST-RUN-001]: ../../contracts/testing.md#test-run-001
[TEST-WF-001]: ../../contracts/testing.md#test-wf-001
[TEST-WF-002]: ../../contracts/testing.md#test-wf-002
[TEST-WF-002A]: ../../contracts/testing.md#test-wf-002a
[TEST-WF-003]: ../../contracts/testing.md#test-wf-003
[TEST-WF-004]: ../../contracts/testing.md#test-wf-004
[TEST-WF-005]: ../../contracts/testing.md#test-wf-005
[TEST-WF-006]: ../../contracts/testing.md#test-wf-006
[TEST-WF-007]: ../../contracts/testing.md#test-wf-007
[TEST-WF-008]: ../../contracts/testing.md#test-wf-008

<!-- Internal Section Anchors -->

[tests-basic]: #tests-basic
[tests-cleanup]: #tests-cleanup
[tests-client-setup]: #tests-client-setup
[tests-complete]: #tests-complete
[tests-diff]: #tests-diff
[tests-in-place]: #tests-in-place
[tests-lookup]: #tests-lookup
[tests-patterns]: #tests-patterns
[tests-precheck]: #tests-precheck
[tests-replacement]: #tests-replacement
[tests-requires-import]: #tests-requires-import
[tests-rolling]: #tests-rolling
[tests-round-trip]: #tests-round-trip
[tests-runners]: #tests-runners
[tests-sequential]: #tests-sequential
[tests-unit]: #tests-unit
[tests-update]: #tests-update
[tests-write-only]: #tests-write-only

<!-- Cross-Document Section Anchors -->

[azure-diff]: ../implementation/azure-patterns.md#azure-diff
[impl-data-source-selection]: ../implementation/implementation-guide.md#impl-data-source-selection
[impl-diff-imports]: ../implementation/implementation-guide.md#impl-diff-imports
[impl-variants]: ../implementation/implementation-guide.md#impl-variants
[migration-removal]: ../implementation/migration-guide.md#migration-removal
[schema-feature-flags]: ../implementation/schema-patterns.md#schema-feature-flags
[schema-helpers]: ../implementation/schema-patterns.md#schema-helpers
[schema-optional-computed]: ../implementation/schema-patterns.md#schema-optional-computed
[schema-removal]: ../implementation/schema-patterns.md#schema-removal
[schema-write-only]: ../implementation/schema-patterns.md#schema-write-only

<!-- External Sources and Examples -->

[action-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/actions/virtual_machine_power/action_test.go#L17-L101
[action-destroy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dataprotection/actions/data_protection_resource_guard_unlock_delete/action_test.go#L16-L98
[ephemeral-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L19-L37
[ephemeral-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go#L63-L78
[function-call]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L103-L123
[function-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L18-L47
[list-filter]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/analysisservices/resources/analysis_services_server/list_test.go#L16
[list-identity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loadbalancer/resources/lb_backend_address_pool/list_test.go#L19-L48
[list-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/virtual_network/list_test.go#L16
[list-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/virtual_network/list.go#L44-L48
[migration-transfer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/bot/resources/bot_channel_alexa/resource_v0_to_v1_test.go#L25-L94
[migration-transfer-cdn]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_endpoint_custom_domain/resource_v0_to_v1_test.go#L21-L84
[secret-recovery-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L253

<!-- TESTING-GUIDELINES-EOF -->
