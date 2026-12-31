# Import comparisons and standalone refresh

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-IMPORT-EOF` as the final marker. Stop if either check fails.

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

**Even without an ignore list**, the current import comparison drops `timeouts` and its children, plus zero counts such as `names.# = "0"` and `labels.% = "0"` on either side. A missing key compares equal to those zero counts, not to `names.# = "1"` or a scalar `priority = "0"`. This is not itself drift. To prove an empty list rather than null, use the [typed list check][tests-lookup] on the step whose result matters.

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
- Check what the selected test initializes before running it. A unit-test name alone does not authorize Azure access ([TEST-RUN-001]).

**These practices help maintain awareness of Azure resource implications while enabling effective testing workflows.**

---

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ../../rules/testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-015]: ../../rules/testing/TEST-PATTERN-015.md#test-pattern-015
[TEST-RUN-001]: ../../rules/testing/TEST-RUN-001.md#test-run-001

<!-- Internal Section Anchors -->

[tests-patterns]: #tests-patterns
[tests-round-trip]: #tests-round-trip

<!-- Cross-Document Section Anchors -->

[tests-lookup]: ./testing-lookup.md#tests-lookup
[tests-requires-import]: ./testing-create.md#tests-requires-import
[tests-rolling]: ./testing-regression.md#tests-rolling
[tests-update]: ./testing-update.md#tests-update

<!-- TESTING-IMPORT-EOF -->
