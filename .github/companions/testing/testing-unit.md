# Unit test decisions and assertions

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-UNIT-EOF` as the final marker. Stop if either check fails.

<a name="tests-unit"></a>

### Go Testing Patterns

Under [TEST-WF-006] and [TEST-PATTERN-005] in the [testing contract](../../contracts/testing.md), start with the behavior, not an assertion library.

| Change | What would the test prove? |
| --- | --- |
| A field uses `validation.StringInSlice(...)` or nested `validation.All(...)` and `validation.Any(...)` | Checking the SDK error text or inspecting the schema would only repeat the implementation. Keep the helpers inline without a dedicated test. |
| A short inline check parses one field | The closure alone is not a reason to extract a helper or demand a test. If a formerly valid configuration was rejected, exercise that configuration in the affected Terraform scenario. |
| A service validator parses ranges and compares endpoints | A formatting check alone cannot detect reversed endpoints. Test the provider's ordering decision directly. |
| A rule depends on another argument at plan time | Exercise the [invalid combination][tests-diff] through Terraform, not a unit test of either field in isolation. |

Suppose `StatusCodeRange` is the service's existing multi-stage validator. These inputs all match the range format. Only the first is strictly increasing. The comment explains why the test belongs in the unit test file; `// Test the validator` would not.

```go
// The format check accepts equal or reversed endpoints, so a regression in
// the provider's ordering check would let invalid ranges through.
func TestStatusCodeRange_Ordering(t *testing.T) {
	for _, tc := range []struct {
		value string
		valid bool
	}{
		{"301-302", true},
		{"301-301", false},
		{"302-301", false},
	} {
		t.Run(tc.value, func(t *testing.T) {
			_, errs := StatusCodeRange(tc.value, "status_code_range")
			if (len(errs) == 0) != tc.valid {
				t.Errorf("expected valid=%t for %q, got errors: %+v", tc.valid, tc.value, errs)
			}
		})
	}
}
```

The example uses the package's ordinary Go test style. For a provider-defined function, [TEST-WF-005] instead exercises the function through `resource.UnitTest`. For Azure lifecycle behavior, use the [acceptance harness][tests-round-trip], not a mocked client replaying fixed API bodies.

---

<!-- Contract Rule References -->

[TEST-PATTERN-005]: ../../rules/testing/TEST-PATTERN-005.md#test-pattern-005
[TEST-WF-005]: ../../rules/testing/TEST-WF-005.md#test-wf-005
[TEST-WF-006]: ../../rules/testing/TEST-WF-006.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[tests-diff]: ./testing-plans.md#tests-diff
[tests-round-trip]: ./testing-import.md#tests-round-trip

<!-- TESTING-UNIT-EOF -->
