# Rolling comparisons, pinned migrations and next-major transitions

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-REGRESSION-EOF` as the final marker. Stop if either check fails.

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

**A reported skip can hide a failure.** The current release-side handler matches unsupported type diagnostics before checking individual properties. A new type registered locally but absent from the release can justify a temporary skip. A misspelled type absent from both builds or a second, unrelated error cannot. Read the complete diagnostic. The property search also descends into nested blocks: if only `child.mode` is configurable locally, a skipped top-level `mode` is still misplaced. Confirm the exact path, kind and provider phase. If the local schema is unavailable, report that uncertainty. Pinned setups do not get this automatic skip.

<a name="tests-migrations"></a>

### Pinned state migrations

For [TEST-PATTERN-013], suppose release `4.12.0` was the last to store a lowercase computed `mode` in schema version 0. The example's `basicV0` and `basic` configure the same object without setting `mode`. The old builder avoids an argument introduced later. The example lives in the resource package in `resource_v0_to_v1_test.go`.

Here both providers read a non-sensitive, immutable `instance_id` that changes on every Create, even when the ARM ID is reused. Use a single `statecheck.CompareValue` from `terraform-plugin-testing` across the two steps. The runner replaces local plan checks, not `ConfigStateChecks`.

```go
// Version 4.12.0 was the last release to store lowercase mode.
// Verify that upgrading the existing object normalizes it without replacement.
func TestAccExample_V0ToV1_4120(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	instance := statecheck.CompareValue(compare.ValuesSame())
	data.ResourceRegressionTest(t, r, []acceptance.TestStep{
		{
			Config: r.basicV0(data),
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).Key("mode").HasValue("standard"),
				check.That(data.ResourceName).Key("instance_id").IsNotEmpty(),
			),
			ConfigStateChecks: []statecheck.StateCheck{
				instance.AddStateValue(data.ResourceName, tfjsonpath.New("instance_id")),
			},
		},
		{
			Config: r.basic(data),
			Check: acceptance.ComposeTestCheckFunc(
				check.That(data.ResourceName).ExistsInAzure(r),
				check.That(data.ResourceName).Key("mode").HasValue("Standard"),
			),
			ConfigStateChecks: []statecheck.StateCheck{
				instance.AddStateValue(data.ResourceName, tfjsonpath.New("instance_id")),
			},
		},
	}, "4.12.0")
}
```

The no-replacement guard rejects both replacement orders at the guarded address. It does not reject a standalone Create or prove the address appeared in the plan. The comparison above catches a new instance while allowing an in-place change. Where no such field exists, trace the available plan and lifecycle evidence; report any unverified continuity rather than inventing a marker. This extra comparison is not required for a configuration-only rolling test.

**Separate fallback inputs.** The pins are illustrative. Suppose an earlier release omitted `mode` and a second setup at `4.12.0` stored a malformed value. All three paths normalize to `Standard`. Verify each last functional release and writer, then vary the released step in separate tests while keeping the local checks above:

| Historical path | Released setup and distinguishing check |
| --- | --- |
| Ordinary at `4.12.0` | `r.basicV0(data)` and `Key("mode").HasValue("standard")` as above. |
| Malformed at the same pin | In `TestAccExample_V0ToV1_4120_Malformed`, use `r.malformedV0(data)` and `Key("mode").HasValue("std?")`. |
| Absent before the field existed | At the verified earlier pin, use `r.beforeMode(data)` and `Key("mode").DoesNotExist()` if the old state omits the scalar key. A present empty string is not absence. |

Confirm the saved shape reaches the registered upgrader before Read or a write can repair it. A shared old URL or a shared final result cannot distinguish these branches.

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

The name-based ID in this example cannot distinguish recreation. If the released import and local Read expose the instance identifier above, compare it at `test` across the **transfer and local steps**, not at the forgotten `setup` address.

<a name="tests-transitions"></a>

### Next-major compatibility

Under [TEST-PATTERN-014], compare the [rename builder][schema-feature-flags] with [whole-surface retirement][migration-removal]. For a rename the compatibility test still runs in both modes, switching only the argument. For retirement, check absence in removal mode and keep the current-mode test while Azure still provisions the object. If provisioning has ended, remove that obsolete scenario.

<!-- Contract Rule References -->

[TEST-PATTERN-013]: ../../rules/testing/TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-014]: ../../rules/testing/TEST-PATTERN-014.md#test-pattern-014
[TEST-PATTERN-018]: ../../rules/testing/TEST-PATTERN-018.md#test-pattern-018

<!-- Cross-Document Section Anchors -->

[migration-removal]: ../implementation/migration-guide.md#migration-removal
[schema-feature-flags]: ../implementation/schema-transitions.md#schema-feature-flags
[tests-round-trip]: ./testing-import.md#tests-round-trip

<!-- External Sources and Examples -->

[migration-transfer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/bot/resources/bot_channel_alexa/resource_v0_to_v1_test.go#L25-L94
[migration-transfer-cdn]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_endpoint_custom_domain/resource_v0_to_v1_test.go#L21-L84

<!-- TESTING-REGRESSION-EOF -->
