Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-003-EOF` as the final marker.

<a name="test-pattern-003"></a>

### TEST-PATTERN-003: Exercise the full compatible configuration during Create
- Rule: Author a dedicated [complete Create][tests-complete] by default when more than `basic` is meaningful. Configure the maximum compatible required and optional inputs, including applicable blocks. Respect mutually exclusive alternatives. Do not duplicate `basic` when it already exercises the full supported shape and there is no distinct Create path to cover.
- Rule: Credit an equivalent full Create in another registered lifecycle test, including the initial apply of an `update` test, with the checks in [TEST-PATTERN-002]. A later in-place update to the full configuration, a builder alone or several narrow variants do not prove that Create accepts the broader configuration.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] describes the maximum compatible configuration under `Example - Resource - Complete`. Compare [alternative inputs][choice-inputs] and [their tests][choice-tests] with an [update test starting with complete][complete-first].

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002

<!-- Cross-Document Section Anchors -->

[tests-complete]: ../../companions/testing/testing-create.md#tests-complete

<!-- External Sources and Examples -->

[choice-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace_policy/r_schema.go#L14
[choice-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace_policy/resource_test.go#L112
[complete-first]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/email_communication_service/resource_test.go#L63
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md

<!-- TEST-PATTERN-003-EOF -->
