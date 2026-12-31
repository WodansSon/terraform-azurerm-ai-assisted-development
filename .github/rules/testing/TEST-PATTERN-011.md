Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-011-EOF` as the final marker.

<a name="test-pattern-011"></a>

### TEST-PATTERN-011: Test the behavior changed by a provider feature
- Rule: For a new provider `features` setting, cover its default and supported permutations in `TestExpandFeatures` and the applicable service tests, update the Framework configuration tests, and exercise the new behavior in a resource acceptance test. [Configuration and resource tests][tests-feature-flags] prove different things.
- Rule: For a material change to an existing feature's resource behavior, cover the changed non-default path when the harness can safely and reliably distinguish it from the default. Trace the effective setting, prerequisite, operation and observable result. Reuse one focused test for genuinely shared behavior; cover materially different paths separately.
- Rule: Routine use of an unchanged shared guard or callback does not require another feature-specific test per resource. Keep the ordinary matrix under [TEST-WF-002]. A successful Create and import cannot establish when the ID was set. Do not manufacture a deployment failure to test standard callback wiring.
- Rule: Use setup that establishes the required condition, including ordinary lifecycle steps, an established failure and retry, or direct client setup. For overwrite, verify that the same remote target already exists outside the tested address's state and that the next apply reaches Create, not Update. An expected failure alone does not establish remote existence. Do not give two managed addresses ownership of one object merely to trigger overwrite.
- Rule: Apply [TEST-PATTERN-012] to polling setup callbacks and [TEST-PATTERN-016] to cleanup, including objects left by failed setup or retry.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-feature.md`][guide-new-feature] requires provider and resource tests for a new feature. Compare [expansion tests][feature-tests] and [Framework configuration tests][framework-feature-tests]. The distinction between changing and reusing existing behavior is a toolkit safeguard.
  - Compare [lifecycle setup][feature-recovery], [retry with overwrite][feature-retry] and [client setup][nested-object-test]. The [ID callback][feature-callback] is conditional; the [Create operation][feature-create] also sets the ID on success.

<!-- Contract Rule References -->

[TEST-PATTERN-012]: ./TEST-PATTERN-012.md#test-pattern-012
[TEST-PATTERN-016]: ./TEST-PATTERN-016.md#test-pattern-016
[TEST-WF-002]: ./TEST-WF-002.md#test-wf-002

<!-- Cross-Document Section Anchors -->

[tests-feature-flags]: ../../companions/testing/testing-features.md#tests-feature-flags

<!-- External Sources and Examples -->

[feature-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_id_callback.go#L20
[feature-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/virtual_machine_run_command/r_create.go#L78
[feature-recovery]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/keyvault/resources/key_vault/resource_test.go#L307
[feature-retry]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/virtual_machine_run_command/resource_test.go#L63
[feature-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/features_test.go#L560
[framework-feature-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/framework/config_test.go#L131
[guide-new-feature]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-feature.md
[nested-object-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/resource_test.go#L110

<!-- TEST-PATTERN-011-EOF -->
