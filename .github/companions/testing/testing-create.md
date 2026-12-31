# Basic and complete Create, duplicate Create and existence

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-CREATE-EOF` as the final marker. Stop if either check fails.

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

## Azure-Specific Testing Guidelines

<a name="tests-existence"></a>

### Resource Existence Checks

The [basic test][tests-round-trip] passes `r` to `ExistsInAzure`. Whether the managed resource is typed or untyped, the harness calls the same `Exists` method on that test helper ([TEST-PATTERN-001]). It supplies a deadline and the resource's primary Terraform state.

**One-shot operation.** Suppose Create requests a run and saves the schedule ID. [Read reconstructs state][impl-read-absence] and Delete does not undo the run. A GET on the schedule proves only that the schedule exists. If the service returns a run ID and exposes its result, check that run's completion. Otherwise report what the provider's wait establishes and what the test cannot independently verify. Do not invent a persistent run, infer success from the parent or expect schedule deletion. Assess import separately. This differs from a persistent association whose membership can be queried after removal.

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

<!-- Contract Rule References -->

[TEST-PATTERN-001]: ../../rules/testing/TEST-PATTERN-001.md#test-pattern-001
[TEST-PATTERN-003]: ../../rules/testing/TEST-PATTERN-003.md#test-pattern-003
[TEST-PATTERN-004]: ../../rules/testing/TEST-PATTERN-004.md#test-pattern-004

<!-- Cross-Document Section Anchors -->

[impl-read-absence]: ../implementation/implementation-read.md#impl-read-absence
[tests-rolling]: ./testing-regression.md#tests-rolling
[tests-round-trip]: ./testing-import.md#tests-round-trip

<!-- TESTING-CREATE-EOF -->
