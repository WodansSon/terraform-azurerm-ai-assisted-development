# Test names, configuration helpers and Terraform formatting

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-FIXTURES-EOF` as the final marker. Stop if either check fails.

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

**Transformation.** Suppose `r.names(data)` returns a fresh slice of simple names in arbitrary order and the fixture requires stable order. Inlining the call into `Join` would lose the sort:

```go
names := r.names(data)
sort.Strings(names)
return fmt.Sprintf("locals {\n  names = %q\n}\n", strings.Join(names, ","))
```

**Readability.** Two positional arguments of the same type can hide which endpoint is which. Here the names document the direction of a one-way link, even though each value is used once:

```go
sourceID := r.endpointID(data, 1)
destinationID := r.endpointID(data, 0)
return fmt.Sprintf(`
resource "azurerm_example_link" "test" {
  source_id      = %q
  destination_id = %q
}
`, sourceID, destinationID)
```

By contrast, a local named `config` that merely forwards `r.basic(data)` adds no such distinction.

<a name="tests-formatting"></a>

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

<a name="tests-helpers"></a>

### Helper Struct Naming

Suppose generation for `azurerm_example_frontdoor` emits `r := ExampleFrontdoorResource{}` but the handwritten tests declare `ExampleFrontDoorResource`. Under [TEST-PATTERN-008], rename the handwritten type, receivers and constructors, including List uses, to `ExampleFrontdoorResource`. Regenerate narrowly and confirm a second run leaves the output unchanged. In review compare those names without running generation. An alias could hide the mismatch at compile time. An established helper already used consistently needs no cosmetic rename. A new lookup of the same name has its own `ExampleFrontdoorDataSource`.

<!-- Contract Rule References -->

[TEST-PATTERN-007]: ../../rules/testing/TEST-PATTERN-007.md#test-pattern-007
[TEST-PATTERN-008]: ../../rules/testing/TEST-PATTERN-008.md#test-pattern-008
[TEST-PATTERN-010]: ../../rules/testing/TEST-PATTERN-010.md#test-pattern-010

<!-- Cross-Document Section Anchors -->

[tests-sequential]: ./testing-sequential.md#tests-sequential

<!-- TESTING-FIXTURES-EOF -->
