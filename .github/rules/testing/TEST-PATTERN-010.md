Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-010-EOF` as the final marker.

<a name="test-pattern-010"></a>

### TEST-PATTERN-010: Embedded Terraform in acceptance tests must use repository-valid indentation
- Rule: Preserve repository formatting in [embedded Terraform configurations][tests-formatting] in `*_test.go` strings. Indent two spaces per nesting level, never tabs or mixed indentation. Inspect the Terraform itself; Go indentation, lint and test execution do not establish compliance.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Repository acceptance-test formatting checks can reject embedded Terraform heredocs in `*_test.go` files even when the Go code itself passes `golangci-lint`.
  - Local CI failure analysis showed tab-indented Terraform configuration lines causing `make tflint` to fail on acceptance-test formatting, so the durable rule is two-space indentation and no tabs inside embedded Terraform config blocks.

<!-- Cross-Document Section Anchors -->

[tests-formatting]: ../../companions/testing/testing-fixtures.md#tests-formatting

<!-- TEST-PATTERN-010-EOF -->
