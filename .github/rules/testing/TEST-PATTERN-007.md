Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-007-EOF` as the final marker.

<a name="test-pattern-007"></a>

### TEST-PATTERN-007: Inline one-use helper arguments in fmt.Sprintf-based config builders
- Rule: In acceptance configuration builders, pass a one-use helper call directly to `fmt.Sprintf` instead of assigning a local just to forward it. Keep a [local result][tests-fixtures] when it is reused, transformed or materially improves readability.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Example - Data Source - Basic` explicitly describes the one-use case. The exceptions distinguish meaningful locals from forwarding.

<!-- Cross-Document Section Anchors -->

[tests-fixtures]: ../../companions/testing/testing-fixtures.md#tests-fixtures

<!-- External Sources and Examples -->

[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-PATTERN-007-EOF -->
