# Sequential suites and generated tests

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-SEQUENTIAL-EOF` as the final marker. Stop if either check fails.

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
- Check [provider dependencies][tests-runners] before moving a case. In this revision the ordinary parallel `TestData` runner supplies `azurerm-alt`, but the ordinary sequential one does not. The sequential regression runners supply both. A regression runner is not a substitute for a lifecycle test.
- Unlike `ResourceTest`, this checkout's `ResourceSequentialTest` passes through the supplied steps. When moving an update test, preserve its [plan protection][tests-replacement], for example with `plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionUpdate)` in `ConfigPlanChecks.PreApply` on a known update.

<!-- Contract Rule References -->

[TEST-WF-008]: ../../rules/testing/TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-lookup]: ./testing-lookup.md#tests-lookup
[tests-replacement]: ./testing-plans.md#tests-replacement
[tests-runners]: ./testing-runners.md#tests-runners

<!-- TESTING-SEQUENTIAL-EOF -->
