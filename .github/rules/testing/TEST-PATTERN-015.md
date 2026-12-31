Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-015-EOF` as the final marker.

<a name="test-pattern-015"></a>

### TEST-PATTERN-015: Prove the data source's own lookup result
- Rule: For new ordinary lookup tests, pass `data.azurerm_{{DATA_SOURCE_SLUG}}` and the data block's label to `acceptance.BuildTestData`. Use `data.DataSourceTest` or its sequential counterpart under [TEST-WF-008]. Trace the effective assertion address through helpers. Check the data source, not just its managed setup. Do not use `ExistsInAzure`, `ImportStep` or `ImportStateVerify` for the lookup. For release comparisons apply [TEST-PATTERN-018] instead.
- Rule: For a new data source, check the results of the minimum lookup ([TEST-WF-002]), not just a filtered variant. For maintenance, cover the affected behavior ([TEST-WF-001]). Identify which [explicit assertion][tests-lookup] would fail for a wrong result in each successful scenario. Credit equivalent checks across registered steps and helpers. Do not require a test per attribute or count an echoed selector as proof of a returned value.
- Rule: For a newly exposed property on an existing data source, prefer an explicit check in `basic`. If the result needs [special setup][TEST-PATTERN-009] that `basic` cannot exercise, check it in that scenario. Do not duplicate equivalent coverage or treat placement alone as a coverage gap.
- Rule: For a known result, use `check.That(data.ResourceName).Key(...)` with the expected value, including applicable normalization, or compare it to a known populated counterpart. Derive expectations from the setup and promised behavior, not just the current Read implementation. For generated values, check presence or the promised format when that is the behavior under test. Presence cannot prove a particular value or selected ID. Equality alone cannot prove population if both keys can be absent.
- Rule: Verify the flattened key against the schema. Check an exact count for cardinality, the expected members for membership and both when both matter. Use positions only for predictable list order, never for set membership. For an expected empty collection, account for elided zero counts. If absence and empty have different meanings, use a check that distinguishes them.
- Rule: For an expected lookup failure, exercise the failing condition and match its specific diagnostic with `ExpectError` instead of asserting successful state.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-fields-to-data-source.md`][guide-new-fields-to-data-source] recommends an explicit check in `basic` under `Tests`. The toolkit checks whether the assertion proves the result, not just where it appears.
  - [`reference-acceptance-testing.md`][reference-acceptance-testing] uses complete setup and checks the exposed values under `Example - Data Source - Basic`. [`guide-new-data-source.md`][guide-new-data-source] distinguishes computed results from configured selectors. [BuildTestData][build-test-data] joins type and label literally; an [existing helper][lookup-address] adds the prefix before checking state.
  - Compare [exact values, presence and a setup comparison][lookup-values] with [a specific error case][lookup-error]. The [network lookup][network-lookup] normalizes location and exposes lists. Its [basic test][lookup-tests] checks the normalized location and single-element lists. The [vendored membership checks][set-checks] match members without assuming an index.
  - The [AzureRM helpers][lookup-checks] delegate to checks where [presence][lookup-presence] accepts the string `0`, [zero counts][lookup-count] can match missing keys and [pair comparison][lookup-pair] accepts two unset attributes. The [typed list size check][lookup-list-size] rejects null. Checking what each assertion proves is a toolkit safeguard.

<!-- Contract Rule References -->

[TEST-PATTERN-009]: ./TEST-PATTERN-009.md#test-pattern-009
[TEST-PATTERN-018]: ./TEST-PATTERN-018.md#test-pattern-018
[TEST-WF-001]: ./TEST-WF-001.md#test-wf-001
[TEST-WF-002]: ./TEST-WF-002.md#test-wf-002
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-lookup]: ../../companions/testing/testing-lookup.md#tests-lookup

<!-- External Sources and Examples -->

[build-test-data]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/acceptance/data.go
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-fields-to-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-data-source.md
[lookup-address]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedhsm/resources/key_vault_managed_hardware_security_module/key_data_source_test.go#L16-L27
[lookup-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/acceptance/check/that.go#L114-L157
[lookup-count]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing.go#L1343-L1352
[lookup-error]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_static_website/data_source_test.go#L17-L42
[lookup-list-size]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/knownvalue/list_size.go#L18-L42
[lookup-pair]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing.go#L1885-L1923
[lookup-presence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing.go#L1206-L1212
[lookup-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source_test.go
[lookup-values]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/relay/resources/relay_namespace/data_source_test.go#L16-L32
[network-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/data_source.go
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[set-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-testing/helper/resource/testing_sets.go#L334-L416

<!-- TEST-PATTERN-015-EOF -->
