# Managed scenarios and test organization

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-SCENARIOS-EOF` as the final marker. Stop if either check fails.

## Test Organization and Structure

### Acceptance Test File Structure
- **Test function placement**: Test functions should be placed before the `Exists` function in the test file
- **Helper function placement**: Test configuration helper functions should be placed after the `Exists` function
- **No duplicate functions**: Remove any duplicate or old test functions to maintain clean file structure
- **Consistent ordering**: Place tests in logical order (basic, update, requires import, other scenarios)

<a name="tests-scenarios"></a>

### Selecting managed-resource scenarios

Apply [TEST-WF-002] to each scenario, not the file name or number of functions. For example:

| Verified inputs and behavior | Decision |
| --- | --- |
| Only `name` and `parent_id`, both required and replacement-only | The [minimum Create][tests-basic] is already maximal. No separate `complete` or in-place `update`. Keep [duplicate creation][tests-requires-import] and [import verification][tests-round-trip] when applicable. |
| Add an optional replacement-only `scope_id` | Exercise the explicit scope in [complete Create][tests-complete]. There is still no in-place transition. |
| A required `display_name` is mutable and there are no optional inputs or alternative paths | No broader Create. Change the required value at the same address in an [update][tests-in-place] test. |
| An existing resource gains a tier-specific `Optional` + `Computed` reset | Add the [focused reset scenario][tests-update] if uncovered. If only one non-default value is valid, go directly from that value to omission. |
| Create always edits the policy supplied by the parent; the policy can be imported | No duplicate-create rejection to exercise. Keep the apply and import pair below. |
| A developer reports a service constraint but it is unclear which inputs can coexist | Identify the unresolved combination. Ask before generating it; do not infer either compatibility or an exemption in review. |

For the always-present policy, a minimal lifecycle case still exercises import:

```go
func TestAccPolicy_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_policy", "test")
	r := PolicyResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.ImportStep(),
	})
}
```

**Independently managed membership.** Suppose `r.basic` attaches `blue` to a parent already linked to `red`. The parent has no Terraform membership field. The association's `Exists` helper parses the parent ID and member key from the association ID, calls the Azure parent GET and looks for `blue` in the complete response list. A response containing only `red` fails the check even though both endpoints exist. If `r.renameParent` changes only the parent display name, the following tests preservation, not an Update of the link:

```go
data.ResourceTest(t, r, []acceptance.TestStep{
	data.ApplyStep(r.basic, r),
	data.ImportStep(),
	data.ApplyStep(r.renameParent, r),
	data.ImportStep(),
})
```

**Validation-only Create.** By contrast, suppose the parent creates the links and association Create only validates them. There is no duplicate write or conflict to exercise here. Its importer and Read only verify the parent; neither can reconstruct any configured links by design. Keep the Azure existence check even though there is no meaningful import comparison. A parent-only lookup is not proof of individual membership. Missing [optional prerequisites][tests-precheck] are not a reason to drop import verification or suppress a lint check.

```go
func TestAccLink_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_link", "test")
	r := LinkResource{}

	data.ResourceTest(t, r, []acceptance.TestStep{
		{ // azignore:AZT012 - the importer and Read verify only the parent and cannot reconstruct the links
			Config: r.basic(data),
			Check:  check.That(data.ResourceName).ExistsInAzure(r),
		},
	})
}
```

**Avoid Excessive Test Cases:**
- Multiple basic tests with minor variations
- Separate tests for each individual field
- Redundant validation tests that do not add value
- Over-testing obvious functionality

<a name="tests-consistency"></a>

### Cross-Implementation Consistency Requirements

Compare outcomes for [shared and variant-specific behavior][impl-variants]. Under [TEST-WF-001] and [TEST-PATTERN-006], target changed behavior not already covered.

For example, if only one variant supports `Premium`, test its conditional requirement there. On a variant that rejects `Premium` outright, the same configuration would exercise the tier validator, not the conditional requirement.

---

<!-- Contract Rule References -->

[TEST-PATTERN-006]: ../../rules/testing/TEST-PATTERN-006.md#test-pattern-006
[TEST-WF-001]: ../../rules/testing/TEST-WF-001.md#test-wf-001
[TEST-WF-002]: ../../rules/testing/TEST-WF-002.md#test-wf-002

<!-- Cross-Document Section Anchors -->

[impl-variants]: ../implementation/implementation-guide.md#impl-variants
[tests-basic]: ./testing-create.md#tests-basic
[tests-complete]: ./testing-create.md#tests-complete
[tests-in-place]: ./testing-update.md#tests-in-place
[tests-precheck]: ./testing-prerequisites.md#tests-precheck
[tests-requires-import]: ./testing-create.md#tests-requires-import
[tests-round-trip]: ./testing-import.md#tests-round-trip
[tests-update]: ./testing-update.md#tests-update

<!-- TESTING-SCENARIOS-EOF -->
