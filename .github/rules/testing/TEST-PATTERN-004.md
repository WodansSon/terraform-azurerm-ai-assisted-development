Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-004-EOF` as the final marker.

<a name="test-pattern-004"></a>

### TEST-PATTERN-004: Prove that duplicate Create requires import
- Rule: Include [duplicate creation][tests-requires-import] by default for managed resources. Omit it only when the resource's behavior makes it demonstrably inapplicable. After the initial apply and existence check under [TEST-PATTERN-002], keep the original address managed and add a distinct Terraform address that attempts Create with import protection enabled.
- Rule: Target the same Azure object, including its effective scope and any parent, as determined by Create's conflict check. For an association, identify what must already be associated to trigger that check. Do not require identical values for unrelated arguments.
- Rule: Expect the specific import conflict emitted by Create. Use `data.RequiresImportErrorStep` with a dedicated builder for the ordinary diagnostic and `data.RequiresImportAssociationErrorStep` for the association diagnostic. Accept equivalent explicit `ExpectError` steps and custom builders. Neither the resource name nor a matching error alone establishes the target.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] under `Which Tests are Required?` and `Example - Resource - Requires Import` specifies the second creation attempt. Compare the builder in [`guide-new-resource.md`][guide-new-resource] and a [parent-scoped duplicate][scoped-duplicate].
  - The [step helpers][import-conflict-steps] select [diagnostic matchers][import-conflict-matchers] that check the Terraform type but not the Azure ID. Compare the [association check][association-conflict] with its [test][association-test]. Checking the target separately is a toolkit safeguard.

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002

<!-- Cross-Document Section Anchors -->

[tests-requires-import]: ../../companions/testing/testing-create.md#tests-requires-import

<!-- External Sources and Examples -->

[association-conflict]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_create.go#L100
[association-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/resource_test.go#L54
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[import-conflict-matchers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/testing.go#L90
[import-conflict-steps]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/steps.go#L161
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[scoped-duplicate]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/resource_test.go#L157

<!-- TEST-PATTERN-004-EOF -->
