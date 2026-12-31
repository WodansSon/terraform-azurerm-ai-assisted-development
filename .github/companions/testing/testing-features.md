# Provider feature coverage

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-FEATURES-EOF` as the final marker. Stop if either check fails.

<a name="tests-feature-flags"></a>

### Provider Feature-Flagged CRUD Branch Coverage

Under [TEST-PATTERN-011], start with what changed. A new resource using the standard overwrite guard still needs its applicable [duplicate Create test][tests-requires-import], not a separate overwrite scenario just for using the guard. A successful Create followed by import looks the same whether the early-ID callback ran or only the completion write ran.

**New setting: provider configuration.** Suppose `example.recover_soft_deleted` preserves automatic recovery by default. Extend the omitted, enabled and disabled cases in `TestExpandFeatures` and the service table. This focused service example shows why explicit `false` matters:

```go
// An omitted recovery setting must preserve automatic recovery without overriding explicit false.
func TestExpandFeaturesExample(t *testing.T) {
	for _, tc := range []struct {
		block map[string]any
		want  bool
	}{
		{map[string]any{}, true},
		{map[string]any{"recover_soft_deleted": true}, true},
		{map[string]any{"recover_soft_deleted": false}, false},
	} {
		input := []any{map[string]any{"example": []any{tc.block}}}
		if got := expandFeatures(input).Example.RecoverSoftDeleted; got != tc.want {
			t.Errorf("recovery for %v: got %t, want %t", tc.block, got, tc.want)
		}
	}
}
```

**Configuration is not pure expansion.** The [Framework default test][framework-default-test] skips before `Load` if `ARM_CLIENT_ID` or `ARM_CLIENT_SECRET` is missing. With both present, client setup can still fail during authentication. Neither outcome verifies the default. Confirm permission and prerequisites before running this path; `TestExpandFeaturesExample` needs neither Azure nor credentials.

Extend the existing service object in `defaultFeaturesList` with `"recover_soft_deleted": basetypes.NewBoolNull()`. After a successful `Load`, check the effective default alongside the other service settings:

```go
if !client.Features.Example.RecoverSoftDeleted {
	t.Error("expected automatic recovery when the setting is omitted")
}
```

**Shared branch.** Suppose two resources pass the same effective flag and deleted-object status to one changed recovery helper and handle its result identically. A test reaching the changed refusal through either caller covers that decision. If the second caller instead retries Create after refusal, the first test cannot detect that retry. Exercise the second outcome separately where safe. Sharing a setting alone proves neither equivalence nor a need for duplicate tests.

**Resource behavior through lifecycle steps.** Neither configuration check proves recovery. Here `recoveryDisabled` sets `recover_soft_deleted = false`. `softDelete` removes only the child from configuration while retaining its parent and disabling purge. Reusing the same name and parent now exercises the refusal instead of automatic recovery:

```go
func TestAccExample_recoveryDisabled(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.recoveryDisabled, r),
		data.ImportStep(),
		{Config: r.softDelete(data)},
		{
			Config:      r.recoveryDisabled(data),
			ExpectError: regexp.MustCompile("cannot recover the soft-deleted item while recovery is disabled"),
		},
	})
}
```

Use the actual provider diagnostic. Applying `recoveryDisabled` to a fresh name alone would succeed in either mode. In this example, deleting the test-owned parent also removes retained children. Verify that behavior for the service or provide separate [cleanup][tests-cleanup].

**Overwrite through an established retry.** Suppose a service reports a specific execution failure after creating the child. In this scenario the child is known to remain in Azure, the first apply saves no child ID, and the test-owned parent covers cleanup even if the retry fails. `retryWithOverwrite` keeps the same address, parent and name, fixes the command and sets `skip_import_check_on_create_and_allow_overwriting_existing_resources = true`. Without overwrite, Create would return an import conflict.

```go
func TestAccExample_retryWithOverwrite(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_example", "test")
	r := ExampleResource{}
	data.ResourceTest(t, r, []acceptance.TestStep{
		{
			Config:      r.failingCommand(data),
			ExpectError: regexp.MustCompile("failed to execute command"),
		},
		data.ApplyStep(r.retryWithOverwrite, r),
		data.ImportStep(),
	})
}
```

If the first request was rejected before creation, the retry could succeed without overwrite. If Terraform already tracks the object, trace the planned action before counting the retry as Create coverage. Do not introduce a failure just to exercise an unchanged feature.

<!-- Contract Rule References -->

[TEST-PATTERN-011]: ../../rules/testing/TEST-PATTERN-011.md#test-pattern-011

<!-- Cross-Document Section Anchors -->

[tests-cleanup]: ./testing-cleanup.md#tests-cleanup
[tests-requires-import]: ./testing-create.md#tests-requires-import

<!-- External Sources and Examples -->

[framework-default-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/framework/config_test.go#L20-L38

<!-- TESTING-FEATURES-EOF -->
