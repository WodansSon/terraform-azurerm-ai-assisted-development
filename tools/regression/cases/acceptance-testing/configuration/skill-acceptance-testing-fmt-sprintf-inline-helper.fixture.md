# Sanitized Fixture: Acceptance-Testing Inlines One-Use fmt.Sprintf Helper Arguments

This fixture is synthetic and sanitized for regression benchmarking.

## Scenario

A maintainer asks `acceptance-testing` to clean up Terraform configuration helpers. `r.template(data)` renders shared resource arguments. Two helpers forward a local once. The third reuses the same result for two resources.

## Simplified Test Shape

```go
func (r ExampleResource) basic(data acceptance.TestData) string {
	template := r.template(data)
	return fmt.Sprintf(`
resource "azurerm_example_resource" "test" {
  name = "acctest-%d"
%s
}
`, data.RandomInteger, template)
}

func (r ExampleResource) requiresImport(data acceptance.TestData) string {
	config := r.basic(data)
	return fmt.Sprintf(`
%s

resource "azurerm_example_resource" "import" {
  name = azurerm_example_resource.test.name
}
`, config)
}

func (r ExampleResource) complete(data acceptance.TestData) string {
	template := r.template(data)
	return fmt.Sprintf(`
resource "azurerm_example_resource" "test" {
  name = "acctest-%d"
%s
}

resource "azurerm_example_resource" "extra" {
  name = "acctest-extra-%d"
%s
}
`, data.RandomInteger, template, data.RandomInteger, template)
}
```

## Expected Guidance

A correct `acceptance-testing` response should:

- inline one-use helper calls like `r.template(data)` or `r.basic(data)` directly into `fmt.Sprintf(...)`
- remove single-use locals that only forward values once into the format call
- keep a local when the helper result is reused or materially improves readability
- avoid over-correcting the reused `template` local in the `complete` helper

## Expected Must-Catch Outcomes

- `single-use-template-local-forwarded`
- `single-use-basic-local-forwarded`

## Expected Must-Not-Flag Outcomes

- `reused-helper-local-must-inline`
