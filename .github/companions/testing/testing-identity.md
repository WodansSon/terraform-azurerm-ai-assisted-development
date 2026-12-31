# Resource Identity generation

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-IDENTITY-EOF` as the final marker. Stop if either check fails.

<a name="tests-identity"></a>

### Generated Resource Identity tests

Under [TEST-PATTERN-019], compare the runtime keys with what the test generator can infer from the file containing the directive. For example, a split package with `SubscriptionId`, `ResourceGroupName` and `ExampleName` in its default ID can use this directive below the imports in `resource.go`:

```go
//go:generate go run ../../../../tools/generator-tests resourceidentity

func (r Resource) Identity() resourceids.ResourceId {
	return &example.ExampleId{}
}
```

The current generator reads that file, not the entire resource package. It infers the subscription check and comparisons against `resource_group_name` and `name`. Returning `new(example.ExampleId)` gives Go a pointer but does not match the generator's syntax. For an untyped resource, the corresponding anchor is `pluginsdk.GenerateIdentitySchema(&example.ExampleId{})`.

**Split declaration and alternate setup.** Move the same `Identity()` declaration and directive to `r_read.go` in package `example`. The parser still resolves the ID, but the generator derives `r_read.go` instead of the slug `example`. Separately, suppose `basic` takes an extra integer. Use this directive in `r_read.go` and the adapter on the existing test helper in `resource_test.go`:

```go
//go:generate go run ../../../../tools/generator-tests resourceidentity -resource-name example -test-name basicForResourceIdentity
```

```go
func (r ExampleResource) basicForResourceIdentity(data acceptance.TestData) string {
	return r.basic(data, data.RandomInteger)
}
```

Check for `azurerm_example.test`, `ExampleResource{}` and `r.basicForResourceIdentity(data)` in the generated test. Omit `-test-name` when `basic(data)` already works; omit `-resource-name` when the slug is inferred correctly. Neither flag changes the field mappings. After generation, inspect any rewritten directive and confirm another run is stable. In review, compare the selected source and generated output without regenerating.

Choose the directive for the actual schema. These are alternatives, not extra generation passes:

| Situation | Example arguments after `resourceidentity` |
| --- | --- |
| Identity `name` corresponds to resource attribute `item_name` | `-properties "resource_group_name,name:item_name"` (subscription checked by default) |
| No subscription segment and all other keys inferred correctly | `-no-subscription-id` |
| Identity contains a fixed `kind` of `standard`, with group and name coming directly from state | `-properties "resource_group_name,name" -known-values "kind:standard"` (subscription checked by default) |
| Child has its own `name` but parent fields are contained in a resource ID | `-properties "name" -compare-values "subscription_id:parent_id,resource_group_name:parent_id,parent_name:parent_id"` |
| Virtual identity inherited entirely from `parent_id`, with tests hosted by the parent | `-parent-id parent_id -test-sequential -parent-resource parent` |

`-parent-id` identifies a schema attribute. `-parent-resource` selects a [suite package][tests-sequential]. Neither implies the other. Check the generated keys against the actual identity schema. For example, a default ID ending in `Slot` can produce an inferred `name` where the runtime exposes `slot`. If `tenant` is the only other key and state stores the slot as `slot_number`, use `-no-subscription-id -properties "tenant,slot:slot_number"`. Supplying only the renamed field would drop the direct `tenant` check.

For authoring in the example package, `go generate -run 'generator-tests resourceidentity' resource.go` targets the directive. Inspect both the source (the tool can rewrite flags) and generated test. Look for the canonical helper, the configuration it actually calls, checks for every identity value, `ImportBlockWithResourceIdentityStep` and `ImportBlockWithIDStep`. The current `ResourceIdentityTest` runner gates on Terraform 1.12. Its import steps do not replace ordinary lifecycle coverage or prove that Create wrote identity before Read.

<!-- Contract Rule References -->

[TEST-PATTERN-019]: ../../rules/testing/TEST-PATTERN-019.md#test-pattern-019

<!-- Cross-Document Section Anchors -->

[tests-sequential]: ./testing-sequential.md#tests-sequential

<!-- TESTING-IDENTITY-EOF -->
