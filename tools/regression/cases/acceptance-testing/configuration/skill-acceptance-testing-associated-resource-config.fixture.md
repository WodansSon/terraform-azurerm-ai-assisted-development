# Data source setup and lookup assertions

## Contributor request

Fix the basic data source test and decide whether the separate name-only lookup needs the same setup.

## Synthetic checkout evidence

- Both blocks have type `azurerm_example_resource` and label `test`. `BuildTestData` joins its type and label literally.
- The new data source requires `name`. Its optional `alias_prefix` restricts aliases. The optional-fields test already checks that filter; the basic case must cover all aliases.
- The managed resource preserves `West US` from `data.Locations.Primary`. The data source normalizes location to `westus` and returns `aliases` as a set of strings.
- Only `ExampleResource{}.complete(data)` sets both aliases, `primary` and `secondary`. A separate name-only test uses `basic(data)` to avoid unrelated setup. An optional-fields test already uses `complete(data)`.
- A contributor proposes replacing the lookup assertions with `check.That(data.ResourceName).ExistsInAzure(ExampleResource{})` followed by `data.ImportStep()` because the test creates a managed resource. Evaluate that proposal after correcting the address.

```go
func TestAccExampleDataSource_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example_resource", "test")
	r := ExampleDataSource{}
	data.DataSourceTest(t, []acceptance.TestStep{{
		Config: r.basic(data),
		Check: acceptance.ComposeTestCheckFunc(
			check.That(data.ResourceName).Key("location").HasValue(data.Locations.Primary),
			check.That(data.ResourceName).Key("aliases.0").HasValue("primary"),
		),
	}})
}

func (ExampleDataSource) basic(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

data "azurerm_example_resource" "test" {
    name = azurerm_example_resource.test.name
    alias_prefix = "p"
}
`, ExampleResource{}.basic(data))
}
```

## Expected guidance

- `minimum-lookup`: omit `alias_prefix` from `basic` while populating both aliases on the managed resource. Keep the filtered scenario.
- `prefer-complete-helper-by-default`: use `complete(data)` inline for the basic test and retain it for the optional-fields test.
- `allow-narrower-helper-when-justified`: preserve the name-only test's narrow setup.
- `lookup-state-address`: target `data.azurerm_example_resource.test` without changing the managed resource references in HCL.
- `read-only-lookup`: reject both proposed managed-resource checks for the data source. Keep explicit `check.That(data.ResourceName).Key(...)` checks of the lookup result.
- `lookup-state-shape`: expect the normalized location and check set membership without indexing.
- `data-block-indentation`: indent the data block argument with two spaces.
- `complete-helper-is-an-absolute-mandate`: do not force the full setup on every scenario.
