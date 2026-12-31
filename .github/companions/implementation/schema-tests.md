# Removal, reset and configuration helpers

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `SCHEMA-TESTS-EOF` as the final marker. Stop if either check fails.

## Testing Schema Patterns

### Advanced Configuration Testing

Suppose the service preserves the [nested monitoring settings][schema-grouping] while monitoring is disabled. Both helpers configure log reads and latency metrics. Only `monitoring.enabled` changes. Check the child selections after disabling the parent; the parent flag alone cannot prove retention.

```go
func TestAccResource_advancedConfiguration(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.advancedConfigurationComplete(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("monitoring.0.enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.logs.0.read_enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.metrics.0.latency_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.advancedConfigurationDisabled(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("monitoring.0.enabled").HasValue("false"),
                check.That(data.ResourceName).Key("monitoring.0.logs.0.read_enabled").HasValue("true"),
                check.That(data.ResourceName).Key("monitoring.0.metrics.0.latency_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
    })
}
```

<a name="schema-removal"></a>

### Field Removal ForceNew Testing

Suppose this importable resource requires only `name`. Its optional `irreversible_feature_enabled` defaults to `false`, and `CustomizeDiff` forces replacement on a change from `true` to `false`. The [two configurations][schema-helpers] change only that argument, from `true` to omitted. Verify that omission really produces this transition for the target resource.

Under [TEST-PATTERN-002], check the action before applying the second configuration. Here `resource` and `plancheck` are `github.com/hashicorp/terraform-plugin-testing/helper/resource` and `github.com/hashicorp/terraform-plugin-testing/plancheck`.

```go
func TestAccResource_irreversibleFeature_removalForcesReplacement(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTestIgnoreRecreate(t, r, []acceptance.TestStep{
        {
            Config: r.withIrreversibleFeature(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("irreversible_feature_enabled").HasValue("true"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withoutIrreversibleFeature(data),
            ConfigPlanChecks: resource.ConfigPlanChecks{
                PreApply: []plancheck.PlanCheck{
                    plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace),
                },
            },
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("irreversible_feature_enabled").HasValue("false"),
            ),
        },
        data.ImportStep(),
    })
}
```

The action check accepts either replacement order and rejects an update or a replacement at another address. It cannot tell which field caused replacement. Changing a `ForceNew` name at the same time would let this test pass even if the feature check broke. The final `false` checks the result, not how Terraform got there. Expect an empty follow-up plan. See [replacement checks][tests-replacement] for the difference between the runners.

<a name="schema-optional-computed"></a>

### Optional+Computed Field Testing

**Omission on Create is not removal.** This importable resource already shipped with required `name` and `sku_name` arguments. Keep those paths. Its mutable `mode` has a tier-dependent default. For the `Regional` tier, the service selects `Standard` on Create and also accepts `Enhanced` and `Premium`. The following field illustrates [IMPL-SCHEMA-001]:

```go
"mode": {
    Type:     pluginsdk.TypeString,
    Optional: true,
    // NOTE: O+C The service selects a different default per tier.
    Computed:     true,
    ValidateFunc: validation.StringInSlice([]string{"Standard", "Enhanced", "Premium"}, false),
},
```

**Remove only `mode` after setting `Premium`.** The same schema can produce different outcomes:

| Intended behavior | Plan and write | Expected state |
| --- | --- | --- |
| Stop managing the value | The plan retains `Premium`. With no other changes, Update does not run. | `Premium` while the remote setting is unchanged. |
| Restore the tier default | On this existing resource, `CustomizeDiff` detects known omission on `Regional` and uses `SetNew` to plan `Standard`. Update sends `Standard` and Read returns it. | `Standard`, then an empty plan. |

**Reset case only.** Call this helper from [CustomizeDiff][impl-diff] with the Plugin SDK diff (`metadata.ResourceDiff` in a typed callback). Here `sku_name` is required, known on the applicable path and replacement-only. The default is known for `Regional`. Leave Create, other tiers, explicit values and unknown expressions alone ([IMPL-SCHEMA-013]).

```go
func planModeReset(diff *pluginsdk.ResourceDiff) error {
    if diff.Id() == "" {
        return nil
    }
    raw := diff.GetRawConfig()
    if !raw.IsKnown() || raw.IsNull() {
        return nil
    }
    tier, mode := raw.GetAttr("sku_name"), raw.GetAttr("mode")
    if !tier.IsKnown() || tier.IsNull() || tier.AsString() != "Regional" || !mode.IsKnown() || !mode.IsNull() {
        return nil
    }
    if diff.Get("mode") != "Standard" {
        if err := diff.SetNew("mode", "Standard"); err != nil {
            return fmt.Errorf("planning reset of `mode`: %+v", err)
        }
    }
    return nil
}
```

In either case, after decoding the typed model and retrieving the writable properties, Update applies the effective change:

```go
if metadata.ResourceData.HasChange("mode") {
    props.Mode = pointer.To(model.Mode)
}
```

The [focused update test][tests-update] exercises the reset using the [helpers below][schema-helpers]. Without the plan change, a reset implemented only in Update would never run on removal alone. Changing another setting in the same step could hide that defect.

For a different field, check the actual Read mapping. A missing key, an empty collection, and a returned default need different assertions. If the resource requires an explicit empty collection to clear a setting, test that input separately from omission.

## Test Configuration Helpers

<a name="schema-helpers"></a>

### Advanced Pattern Helpers

`basic` and `withMode` belong to the [mode example][schema-optional-computed]. The last two helpers illustrate a [different schema][schema-removal] that requires only `name`.

```go
func (r ResourceResource) basic(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name     = "acctest-%d"
  sku_name = "Regional"
}
`, data.RandomInteger)
}

func (r ResourceResource) withMode(data acceptance.TestData, mode string) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name     = "acctest-%d"
  sku_name = "Regional"
  mode     = %q
}
`, data.RandomInteger, mode)
}

func (r ResourceResource) withIrreversibleFeature(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name                         = "acctest-%d"
  irreversible_feature_enabled = true
}
`, data.RandomInteger)
}

func (r ResourceResource) withoutIrreversibleFeature(data acceptance.TestData) string {
    return fmt.Sprintf(`
provider "azurerm" {
  features {}
}

resource "azurerm_resource" "test" {
  name = "acctest-%d"
}
`, data.RandomInteger)
}
```

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../../rules/implementation/IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-013]: ../../rules/implementation/IMPL-SCHEMA-013.md#impl-schema-013
[TEST-PATTERN-002]: ../../rules/testing/TEST-PATTERN-002.md#test-pattern-002

<!-- Internal Section Anchors -->

[schema-helpers]: #schema-helpers
[schema-optional-computed]: #schema-optional-computed
[schema-removal]: #schema-removal

<!-- Cross-Document Section Anchors -->

[impl-diff]: ./implementation-diff.md#impl-diff
[schema-grouping]: ./schema-blocks.md#schema-grouping
[tests-replacement]: ../testing/testing-plans.md#tests-replacement
[tests-update]: ../testing/testing-update.md#tests-update

<!-- SCHEMA-TESTS-EOF -->
