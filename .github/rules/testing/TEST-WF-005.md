Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-005-EOF` as the final marker.

<a name="test-wf-005"></a>

### TEST-WF-005: Provider-defined functions should use focused framework unit tests
- Rule: Provider-defined function tests should live under `internal/provider/function/*_test.go` and use `resource.UnitTest` with framework provider factories.
- Rule: Provider-defined function tests should gate on Terraform 1.8 support and [prove outputs][tests-specialized] from `provider::azurerm::<name>(...)` calls rather than inventing a resource-style lifecycle harness.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/parse_resource_id_test.go`
  - Upstream provider implementation in `hashicorp/terraform-provider-azurerm/internal/provider/function/normalise_resource_id_test.go`

<!-- Cross-Document Section Anchors -->

[tests-specialized]: ../../companions/testing/testing-specialized.md#tests-specialized

<!-- TEST-WF-005-EOF -->
