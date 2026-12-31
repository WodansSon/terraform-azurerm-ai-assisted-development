Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-002-EOF` as the final marker.

<a name="test-wf-002"></a>

### TEST-WF-002: Determine each managed-resource scenario independently
- Rule: For a new managed resource or materially new managed mode, assess the [lifecycle scenarios][tests-scenarios] below. For maintenance, apply [TEST-WF-001] to the changed behavior and affected tests, not unrelated gaps in the existing suite.
- Rule: Use the effective schema, plan constraints, intended lifecycle, generated configurations and registered steps. Consider concrete developer explanations of service limits. Do not invent inputs, Azure behavior or exceptions. A missing implementation, lint suppression or absent test does not establish that a scenario is impossible.
  - `basic`: Require a minimum valid Create for every ordinary managed resource under [TEST-PATTERN-001].
  - `requiresImport`: Apply [TEST-PATTERN-004] when Create must reject an existing object. Verify exceptions under [IMPL-WF-002B] independently of import verification.
  - `complete`: Apply [TEST-PATTERN-003] to a broader compatible Create or a materially different supported Create path.
  - `update`: Identify a supported [in-place transition][tests-in-place], including any conditional replacement rules. Change mutable inputs across consecutive applies at the same address, keeping replacement-only inputs stable. Verify the effective transition under [TEST-PATTERN-002]. Exercise removal or disabling when supported and relevant. Assess promised `Optional` + `Computed` resets separately. Omit in-place coverage when no such transition exists.
  - Import verification: Apply [TEST-PATTERN-002] per step. Check what the importer and Read can reconstruct, not just whether an importer is registered.
- Rule: Decide each scenario separately. **Applicable** and uncovered: author it or report the demonstrated gap in review. **Already covered**: credit equivalent steps without duplication. **Not applicable**: identify the concrete reason and omit only that scenario. **Undetermined**: identify the missing fact; ask the developer before authoring that scenario, or disclose uncertainty in review without presuming a defect or an exception.
- Rule: A missing optional fixture affects execution, not applicability. Keep the scenario and apply [TEST-WF-002A]. A skip is not a pass.
- Rule: For a new data source, exercise the minimum valid [lookup inputs][tests-lookup] in `basic`, including any mandatory choice but no optional filters. Add other scenarios as warranted. Select managed setup independently under [TEST-PATTERN-009] and check results under [TEST-PATTERN-015]. Do not apply the managed-resource matrix to data sources, list queries, ephemeral resources, Actions or provider-defined functions.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] defines the minimum matrix and illustrates both broad and focused changes under `Example - Resource - Update`. Compare [`guide-new-resource.md`][guide-new-resource] Steps 8 and 9 with the focused changes in [`guide-new-fields-to-resource.md`][guide-new-fields-to-resource]. The four decisions are toolkit safeguards.
  - Compare [required replacement-only inputs][immutable-inputs] with an [optional replacement-only input][immutable-option]. The [always-present policy][policy-create] still has [import verification][policy-test].

<!-- Contract Rule References -->

[IMPL-WF-002B]: ../implementation/IMPL-WF-002B.md#impl-wf-002b
[TEST-PATTERN-001]: ./TEST-PATTERN-001.md#test-pattern-001
[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002
[TEST-PATTERN-003]: ./TEST-PATTERN-003.md#test-pattern-003
[TEST-PATTERN-004]: ./TEST-PATTERN-004.md#test-pattern-004
[TEST-PATTERN-009]: ./TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-015]: ./TEST-PATTERN-015.md#test-pattern-015
[TEST-WF-001]: ./TEST-WF-001.md#test-wf-001
[TEST-WF-002A]: ./TEST-WF-002A.md#test-wf-002a

<!-- Cross-Document Section Anchors -->

[tests-in-place]: ../../companions/testing/testing-update.md#tests-in-place
[tests-lookup]: ../../companions/testing/testing-lookup.md#tests-lookup
[tests-scenarios]: ../../companions/testing/testing-scenarios.md#tests-scenarios

<!-- External Sources and Examples -->

[guide-new-fields-to-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[immutable-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_server_dns_alias/r_schema.go#L13
[immutable-option]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/sentinel/resources/sentinel_data_connector_iot/r_schema.go#L12
[policy-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/authorization/resources/role_management_policy/r_create.go#L17
[policy-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/authorization/resources/role_management_policy/resource_test.go#L38
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-WF-002-EOF -->
