Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-001-EOF` as the final marker.

<a name="test-wf-001"></a>

### TEST-WF-001: Prefer narrow, scenario-focused test updates
- Rule: Add only the smallest set of acceptance-test scenarios needed to validate the changed behavior.
- Rule: Do not add broad or redundant test coverage when existing `basic`, `requiresImport`, `update`, or import patterns already cover the behavior acceptably.
- Rule: In new or changed [test configurations][tests-fixtures], put the resource under test last. Prefer the lowest or cheapest SKU that exercises the scenario unless a concrete reason such as provisioning time favors another. For password fixtures use a fixed synthetic value meeting the service rules unless the test exercises password generation. Never use real credentials.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Considerations` distinguishes fixture choices from the behavior being tested. Narrow maintenance scope is a toolkit safeguard.

<!-- Cross-Document Section Anchors -->

[tests-fixtures]: ../../companions/testing/testing-fixtures.md#tests-fixtures

<!-- External Sources and Examples -->

[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-WF-001-EOF -->
