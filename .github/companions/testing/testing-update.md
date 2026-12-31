# In-place updates and resets

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-UPDATE-EOF` as the final marker. Stop if either check fails.

<a name="tests-in-place"></a>

### Verifying an in-place Update

**Ordinary change.** In the [document test][tests-complete], `r.complete` sets `description = "initial"`. Here is `r.updated` for that test. The source URL is stable, the description is mutable and Terraform plans the new value on the existing document.

```go
func (r DocumentResource) updated(data acceptance.TestData) string {
	return fmt.Sprintf(`
%s

resource "azurerm_document" "test" {
  name        = "acctest-%d"
  source_url  = azurerm_document_source.test.url
  description = "revised"
}
`, r.template(data), data.RandomInteger)
}
```

Under [TEST-WF-002] and [TEST-PATTERN-002], the ordinary `ResourceTest` sequence above is sufficient. Its guard rules out replacement; the change from `initial` to `revised` is what exercises Update. Existence and import can also pass when nothing changes.

| Variation | What the test exercises |
| --- | --- |
| Both builders emit `initial`, but a tag changes on the source without changing its URL | Only the prerequisite changes. Correct the document input, not the plan check. |
| Both configurations use `lifecycle { ignore_changes = [description] }` | Terraform retains `initial`. Use a configuration without that exclusion to exercise the description change. |
| The description is ignored but a mutable tag on the document changes | The document updates, but only the tag change is covered. Even a positive Update check would pass. |
| Both changes are planned on the document and verified by the ordinary lifecycle checks | Credit both together. No separate test per field is needed. |

**Mixed actions.** Suppose the same test also checks replacement when only the document name changes. `r.renamed` keeps the revised description and source. Use this sequence **instead of** the ordinary one. The [runner][tests-replacement] permits replacement throughout, so check each transition before apply:

```go
update := data.ApplyStep(r.updated, r)
update.ConfigPlanChecks = resource.ConfigPlanChecks{
	PreApply: []plancheck.PlanCheck{
		plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionUpdate),
	},
}
replace := data.ApplyStep(r.renamed, r)
replace.ConfigPlanChecks = resource.ConfigPlanChecks{
	PreApply: []plancheck.PlanCheck{
		plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace),
	},
}
data.ResourceTestIgnoreRecreate(t, r, []acceptance.TestStep{
	data.ApplyStep(r.complete, r),
	data.ImportStep(),
	update,
	data.ImportStep(),
	replace,
	data.ImportStep(),
})
```

Putting these checks on ordinary `ResourceTest` steps would overwrite both with the no-replacement guard. For a [sequential suite][tests-sequential], keep its non-parallel runner and supply the action checks on the steps it preserves.

<a name="tests-update"></a>

### Focused Update test for a promised reset

Use the **reset** case in the [Optional + Computed example][schema-optional-computed] under [TEST-PATTERN-002]. The [configuration helpers][schema-helpers] keep the address, name and tier fixed. The first `basic` checks the Create default. `Enhanced` to `Premium` checks an explicit update. Returning to `basic` removes only `mode` and checks that the provider restores `Standard`.

If the plan instead retains `Premium`, refresh and import can agree and the next plan can be empty. The final `HasValue` catches the failed reset. For intentional retention, expect `Premium` instead. Use `DoesNotExist()` only when the key should actually disappear from state.

```go
func TestAccResource_modeUpdate(t *testing.T) {
    data := acceptance.BuildTestData(t, "azurerm_resource", "test")
    r := ResourceResource{}

    data.ResourceTest(t, r, []acceptance.TestStep{
        {
            Config: r.basic(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Standard"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withMode(data, "Enhanced"),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Enhanced"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.withMode(data, "Premium"),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Premium"),
            ),
        },
        data.ImportStep(),
        {
            Config: r.basic(data),
            Check: acceptance.ComposeTestCheckFunc(
                check.That(data.ResourceName).ExistsInAzure(r),
                check.That(data.ResourceName).Key("mode").HasValue("Standard"),
            ),
        },
        data.ImportStep(),
    })
}
```

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ../../rules/testing/TEST-PATTERN-002.md#test-pattern-002
[TEST-WF-002]: ../../rules/testing/TEST-WF-002.md#test-wf-002

<!-- Cross-Document Section Anchors -->

[schema-helpers]: ../implementation/schema-tests.md#schema-helpers
[schema-optional-computed]: ../implementation/schema-tests.md#schema-optional-computed
[tests-complete]: ./testing-create.md#tests-complete
[tests-replacement]: ./testing-plans.md#tests-replacement
[tests-sequential]: ./testing-sequential.md#tests-sequential

<!-- TESTING-UPDATE-EOF -->
