Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-005-EOF` as the final marker.

<a name="test-pattern-005"></a>

### TEST-PATTERN-005: Select validator coverage by what the provider implements
- Rule: Trace the field's validator and any helpers under [IMPL-SCHEMA-005]. For an unchanged shared validator, SDK helper or readable inline composition, do not add or require a wrapper, unit test or acceptance test just to prove the helper works.
- Rule: A short inline check does not by itself warrant extraction or a unit test. For genuinely complex service-local validation, require [focused unit coverage][tests-unit] of the provider's own decisions, including valid input and the failure boundary. Apply [TEST-WF-006]. Do not repeat adequate validator coverage in an acceptance test.
- Rule: If the change affects a Terraform plan, lifecycle or Azure interaction, cover that distinct outcome even when the field uses an SDK helper. Apply [TEST-PATTERN-006] to cross-field `CustomizeDiff` logic. If the behavior or existing coverage cannot be established, state the gap instead of assuming a missing test.
- Rule: Choose unit assertions only after establishing the need for the test. Follow nearby unit tests and verify dependencies in the checkout. Neither mandate nor prohibit Testify by name; do not add an assertion dependency just to follow an example.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - [Maintainer feedback on duplicate coverage][duplicate-coverage-review] concerned an already tested validator, not a requirement to unit test every property.
  - [Review of an unnecessary custom validator and test][validator-review] and the [merged change][validator-merge] distinguish inline composition from acceptance coverage of the corrected behavior.
  - The provider's [range validator][range-validator] and [unit cases][range-tests] distinguish numeric ordering from format checks.

<!-- Contract Rule References -->

[IMPL-SCHEMA-005]: ../implementation/IMPL-SCHEMA-005.md#impl-schema-005
[TEST-PATTERN-006]: ./TEST-PATTERN-006.md#test-pattern-006
[TEST-WF-006]: ./TEST-WF-006.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[tests-unit]: ../../companions/testing/testing-unit.md#tests-unit

<!-- External Sources and Examples -->

[duplicate-coverage-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/31957#discussion_r3116940446
[range-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/validate/network_connection_monitor_valid_status_code_ranges_test.go
[range-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/validate/network_connection_monitor_valid_status_code_ranges.go
[validator-merge]: https://github.com/hashicorp/terraform-provider-azurerm/commit/e4dbe7e66af3ea58f7919b77c3d13b9da924ea97
[validator-review]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33023#discussion_r3779746650

<!-- TEST-PATTERN-005-EOF -->
