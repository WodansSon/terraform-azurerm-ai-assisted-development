Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-002-EOF` as the final marker.

<a name="test-pattern-002"></a>

### TEST-PATTERN-002: Select checks by Terraform surface and test step
- Rule: Distinguish ordinary lifecycle tests from release comparisons ([TEST-PATTERN-018], [TEST-PATTERN-013]) and generated Resource Identity tests ([TEST-PATTERN-019]). Use those runners' own checks rather than inserting ordinary apply/import steps.
- Rule: Identify the object under test from the configuration and assertion address, not the setup helper. For a read-only data source use [TEST-PATTERN-015] instead of the managed-resource checks below.
- Rule: For an association, distinguish [what Create validates][tests-scenarios] from what the test proves. Verify the binding in Azure or find the exact member in the Azure API response for the parent. Neither endpoint existence nor the parent's Terraform state proves the link. This check does not require a parent schema field. A parent-only edit can demonstrate preservation when the link is checked before and after, not an in-place Update of the association. Decide duplicate creation and import comparison independently under [TEST-WF-002].
- Rule: When testing [independent removal][tests-detach], establish the initial Azure condition below, then apply a configuration that removes only the association or standalone configuration resource. Before teardown or reapplying it, verify that its address is absent from Terraform state, the same parent remains in state and Azure and the intended Azure outcome holds. A missing parent, failed lookup or incomplete result cannot prove removal. Credit equivalent checks by the runner or test. Do not require an extra scenario for every resource or apply this rule to ordinary teardown ([TEST-PATTERN-016]).
  - Detachment: establish the link, then verify the exact binding or member is gone and unrelated memberships remain.
  - Configuration reset: establish a distinguishable non-default setting, then verify the underlying object survives with the promised default or inheritance and unrelated settings intact. If an explicit value can match the inherited value, verify inheritance rather than numeric equality alone. Do not expect a reset for intentional state-only release.
- Rule: For each successful apply that leaves the managed resource under test present, require `check.That(data.ResourceName).ExistsInAzure(r)` directly or through a helper such as `data.ApplyStep`. A state key's `Exists()` is not an Azure lookup. Follow the apply with `data.ImportStep()` when import is supported and meaningful state can be compared. Credit equivalent verification of the same resource with `ImportState` and `ImportStateVerify` enabled.
- Rule: Distinguish a verified inability to reconstruct any comparable state from a broken importer or Read. One non-returned input does not excuse omitting verification of the rest. An import exception does not waive the existence check.
- Rule: Evaluate each step separately. Do not require the pair on plan-only, expected-error or destroy steps. In `requiresImport`, check existence after the initial apply, then exercise duplicate creation under [TEST-PATTERN-004] instead of inserting an import round trip. For other omissions, identify the specific check that cannot apply and why.
- Rule: When a test claims a particular change forces replacement, isolate that transition at the same resource address. Verify that the runner preserves a [check for replacement][tests-replacement] of that address on the plan being tested. For a [replacement apply][schema-removal], use `ResourceTestIgnoreRecreate` with `plancheck.ExpectResourceAction(data.ResourceName, plancheck.ResourceActionReplace)` in `ConfigPlanChecks.PreApply` or an equivalent effective check. Allowing recreation, `ExpectNonEmptyPlan`, and matching final state do not prove the action.
- Rule: Credit [Update coverage][tests-in-place] only for the in-place change the tested object actually undergoes. Compare the generated inputs with prior state and applicable planning rules. A no-op, a change only to setup or a fresh Create does not exercise Update. If another input triggers Update, verify that the claimed change also takes effect. A suppressed change is not covered by an Update action alone. Do not assume that removal, explicit disablement, and the reverse transition have the same effect.
- Rule: For ordinary updates with a demonstrated mutable change, keep the runner's no-replacement guard. Do not require an explicit action assertion or a separate test per field. When the runner permits replacement, require an effective in-place action check on the tested address and step. Verify which checks survive the runner, not just what the test declares.
- Rule: Account for the checkout's [comparison filters and ignore semantics][tests-round-trip]. Ignore only attributes that demonstrably cannot round-trip, not merely because they are sensitive. Check which other keys an ignore prefix would exclude before using it.
- Rule: Do not repeat routine field checks alongside import verification. For a value under test that could be wrong in both states or is excluded from comparison, use a focused AzureRM `check.That(...).Key(...)` assertion at the phase that must establish the result.
- Rule: When testing [standalone refresh][tests-refresh], verify the expected state at the same address after refresh with unchanged configuration, before another write can mask a failure. Distinguish retaining a creation-only value from reconstructing a recoverable value. For retention, establish the value before refresh too. Credit equivalent coverage; otherwise use a `RefreshState` step with a focused `Check` before applicable import verification. Do not add a refresh step by default or require one solely because a field is excluded from import or is `Optional` + `Computed`.
- Rule: For an [Optional + Computed transition][schema-optional-computed], establish the intended outcome under [IMPL-SCHEMA-001]. Check the configured value and the expected result after omission: retention, reset, or absence. Do not infer it from the Create default or from import agreement. Distinguish an explicit clear from omission.
- Rule: When a change introduces or materially changes a promised in-place reset of an `Optional` + `Computed` argument, author a [focused acceptance test][tests-update] unless equivalent coverage exists. Assert the effective default on initial omission, an explicit non-default value, a second distinct non-default value when supported, then the restored default after removing only that argument. Keep the ordinary existence, applicable import and no-replacement checks. Do not require a duplicate test or a reset for intentional retention.
- Rule: To prove argument removal alone works, start from a distinguishable non-default value. Compare the generated configurations at the same address, keep prerequisites valid, and isolate removal from other changes that could trigger the write or mask the result. Check whether the plan actually reaches Update before crediting in-place reset coverage.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] demonstrates the basic, update and requires-import sequences. [ApplyStep][apply-step] explains why it checks only existence. Requiring evidence for deviations is a toolkit safeguard.
  - The [runners][acceptance-runners] differ in whether they overwrite plan checks. The [ordinary guard][update-guard] excludes replacement, not a no-op. Compare an [ordinary update][update-ordinary] with a [mixed-action test][update-mixed] that preserves [positive action checks][update-action]. Checking the intended input as well as the action is a toolkit safeguard.
  - The [vendored apply sequence][apply-sequence] checks the saved plan before apply and [plan emptiness after refresh][refresh-plan]. A [conditional replacement test][replacement-test] checks one direction; a [release-dependent test][release-test] distinguishes omission from addition.
  - The [reset test][reset-test] checks each transition in addition to import verification. Compare its [omitted and explicit configurations][reset-configs]. For the applicable tier, [CustomizeDiff][customize-diff] plans the default and [Update][update] sends it. Requiring focused coverage for that behavior is a toolkit safeguard.
  - [ImportStepFor][import-step] enables verification and rejects data source addresses. The [vendored comparison][import-comparison] skips zero collection counts, removes ignored key prefixes and timeout attributes from both sides, then compares the remaining attributes.
  - The [apply check][refresh-apply-check] precedes the [conditional refresh-only apply][refresh-automatic]. [Import reads the current state][refresh-baseline], so it can agree with an already incorrect refresh. A [refresh step][refresh-check] passes refreshed state to `Check`.
  - Compare a [creation-only output test][refresh-output] with its [Read mapping][refresh-preservation]. A [provider helper][refresh-step] inserts refresh before import. Requiring an assertion that proves the specific refresh result is a toolkit safeguard, not a universal extra step.
  - Compare [checking a membership across a parent edit][association-preservation] with the [membership lookup][association-exists]. In a different [link test][fixture-case], the [custom importer][link-import] and [Read][link-read] check the parent without reconstructing the configured relationships.
  - A [removal step][association-removal] uses the surviving parent's address to [check for non-default settings][reset-lookup]. Another [Delete restores inheritance][reset-inheritance] rather than deleting the underlying object. The [client callback][association-callback] needs an address still in state. The [runner][refresh-apply-check] passes post-apply state to an ordinary `Check` but pre-destroy state to a destroy `Check`. Requiring both state removal and Azure detachment or reset before parent teardown is a toolkit safeguard.

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ../implementation/IMPL-SCHEMA-001.md#impl-schema-001
[TEST-PATTERN-004]: ./TEST-PATTERN-004.md#test-pattern-004
[TEST-PATTERN-013]: ./TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-015]: ./TEST-PATTERN-015.md#test-pattern-015
[TEST-PATTERN-016]: ./TEST-PATTERN-016.md#test-pattern-016
[TEST-PATTERN-018]: ./TEST-PATTERN-018.md#test-pattern-018
[TEST-PATTERN-019]: ./TEST-PATTERN-019.md#test-pattern-019
[TEST-WF-002]: ./TEST-WF-002.md#test-wf-002

<!-- Cross-Document Section Anchors -->

[schema-optional-computed]: ../../companions/implementation/schema-tests.md#schema-optional-computed
[schema-removal]: ../../companions/implementation/schema-tests.md#schema-removal
[tests-detach]: ../../companions/testing/testing-detachment.md#tests-detach
[tests-in-place]: ../../companions/testing/testing-update.md#tests-in-place
[tests-refresh]: ../../companions/testing/testing-import.md#tests-refresh
[tests-replacement]: ../../companions/testing/testing-plans.md#tests-replacement
[tests-round-trip]: ../../companions/testing/testing-import.md#tests-round-trip
[tests-scenarios]: ../../companions/testing/testing-scenarios.md#tests-scenarios
[tests-update]: ../../companions/testing/testing-update.md#tests-update

<!-- External Sources and Examples -->

[acceptance-runners]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/testcase.go#L77-L165
[apply-sequence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L135
[apply-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/steps.go#L20
[association-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/steps.go#L76-L93
[association-exists]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/resource_test.go#L97-L139
[association-preservation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/resource_test.go#L44-L61
[association-removal]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_network_rules/resource_test.go#L156-L183
[customize-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource.go#L95-L119
[fixture-case]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/resource_test.go#L37
[import-comparison]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L356
[import-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/steps.go#L136
[link-import]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/import.go#L17
[link-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_read.go#L19
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[refresh-apply-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L198-L242
[refresh-automatic]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L471-L483
[refresh-baseline]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_import_state.go#L54-L65
[refresh-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_refresh_state.go#L35-L63
[refresh-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/resource_test.go#L82-L102
[refresh-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_new_config.go#L392
[refresh-preservation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_read.go#L30-L51
[refresh-step]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/orchestrated_virtual_machine_scale_set/resource_skuprofile_test.go#L17-L32
[release-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/public_ip_prefix/resource_test.go#L291
[replacement-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/recoveryservices/resources/recovery_services_vault/resource_test.go#L41
[reset-configs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource_test.go#L885-L954
[reset-inheritance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loganalytics/resources/log_analytics_workspace_table/r_delete.go#L30-L48
[reset-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_network_rules/resource_test.go#L186-L215
[reset-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource_test.go#L237-L278
[update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_update.go#L44-L89
[update-action]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/plancheck/expect_resource_action.go#L18-L86
[update-guard]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/helpers/is_not_resource_action.go#L20-L80
[update-mixed]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_discovery_workspace/resource_test.go#L84-L137
[update-ordinary]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/resource_test.go#L74-L97

<!-- TEST-PATTERN-002-EOF -->
