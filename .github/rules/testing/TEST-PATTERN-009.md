Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-009-EOF` as the final marker.

<a name="test-pattern-009"></a>

### TEST-PATTERN-009: Data source tests should prefer the associated resource complete config by default
- Rule: When a data source test needs [managed resources as setup][tests-lookup], prefer the associated resource's `complete(data)` helper so optional values are available to check.
- Rule: Use `basic(data)` or a scenario-specific helper when `complete(data)` is unavailable, the test is intentionally narrow, or the fuller setup introduces unrelated dependencies. Keep the fuller setup when the assertions depend on it.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] recommends `complete` under `Example - Data Source - Basic`. The [provider's lookup tests][lookup-tests] illustrate the narrower setup exception.

<!-- Cross-Document Section Anchors -->

[tests-lookup]: ../../companions/testing/testing-lookup.md#tests-lookup

<!-- External Sources and Examples -->

[lookup-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source_test.go
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-PATTERN-009-EOF -->
