# Data source setup and lookup assertions

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-LOOKUP-EOF` as the final marker. Stop if either check fails.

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

**Extending an existing data source ([TEST-PATTERN-015]).** Suppose `endpoints.0.name` is newly exposed. The `basic` setup already creates `primary`, so add the exact name check shown in the test. The count alone would also accept one endpoint named `secondary`.

Now suppose `mode` is returned only for an enabled feature that needs separate setup. In the enabled scenario, check `check.That(data.ResourceName).Key("mode").HasValue("Premium")` when the setup selects `Premium`. If a registered helper already makes that check on the lookup, keep it without duplicating it in `basic`. Checking only the managed resource would miss a wrong lookup result.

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

If the documented result is specifically `rev-` followed by eight lowercase hexadecimal digits, replace the presence check with `lookup.Key("revision").MatchesRegex(regexp.MustCompile("^rev-[0-9a-f]{8}$"))`. `Exists()` would accept `rev-invalid`; an unanchored match could accept `rev-1234abcd-extra`. Do not assume a format for an opaque value or substitute this shape check for an exact ID comparison.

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

<!-- Contract Rule References -->

[TEST-PATTERN-009]: ../../rules/testing/TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-015]: ../../rules/testing/TEST-PATTERN-015.md#test-pattern-015

<!-- Cross-Document Section Anchors -->

[impl-data-source-selection]: ../implementation/implementation-lookup-results.md#impl-data-source-selection

<!-- TESTING-LOOKUP-EOF -->
