# Plan validation and replacement

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-PLANS-EOF` as the final marker. Stop if either check fails.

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

<a name="tests-replacement"></a>

### Replacement checks

Compare the [field removal test][schema-removal] with the [in-place update][tests-in-place] under [TEST-PATTERN-002]:

- `ResourceTest` replaces `ConfigPlanChecks` on configured, non-plan-only steps with a guard against replacement of `data.ResourceName`. Adding a positive replacement check to that step does not override the runner.
- `ResourceTestIgnoreRecreate` preserves the supplied checks for the whole test and retains destroy verification. The runner permits replacement; the `PreApply` check on the transition requires it. In a mixed test, use `ResourceActionUpdate` for a step expected to update the object in place.
- On an apply step, `ExpectNonEmptyPlan` expects changes in the follow-up refresh plan, not replacement in the original plan. That can be appropriate after a deliberate out-of-band deletion, not as proof of replacement. A `PlanOnly` step cannot use `PreApply`.

---

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ../../rules/testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-006]: ../../rules/testing/TEST-PATTERN-006.md#test-pattern-006

<!-- Internal Section Anchors -->

[tests-replacement]: #tests-replacement

<!-- Cross-Document Section Anchors -->

[azure-diff]: ../implementation/azure-diff.md#azure-diff
[impl-diff-imports]: ../implementation/implementation-import.md#impl-diff-imports
[schema-removal]: ../implementation/schema-tests.md#schema-removal
[tests-in-place]: ./testing-update.md#tests-in-place
[tests-unit]: ./testing-unit.md#tests-unit

<!-- TESTING-PLANS-EOF -->
