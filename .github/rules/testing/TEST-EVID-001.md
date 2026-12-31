Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-EVID-001-EOF` as the final marker.

<a name="test-evid-001"></a>

### TEST-EVID-001: Do not invent acceptance patterns
- Rule: Do not invent new acceptance-test structure when an existing provider test pattern already covers the scenario.
- Rule: Use nearby same-service tests for naming, configuration helpers and assertion style. A sibling's inputs or omissions do not establish which scenarios apply to the target.
- Rule: Put resource and data source acceptance tests in the [host's external `_test` package][tests-types]. Use the suite host under [TEST-WF-008] when cases share a sequential suite.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Test Package` explains the import cycle. Compare the [host and fixture examples][tests-fixtures]. Checking sibling patterns without inferring applicability is a toolkit safeguard.

<!-- Contract Rule References -->

[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-fixtures]: ../../companions/testing/testing-fixtures.md#tests-fixtures
[tests-types]: ../../companions/testing/testing-guidelines.md#tests-types

<!-- External Sources and Examples -->

[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-EVID-001-EOF -->
