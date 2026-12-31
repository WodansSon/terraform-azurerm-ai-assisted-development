Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-007C-EOF` as the final marker.

<a name="impl-wf-007c"></a>

### IMPL-WF-007C: Distinguish the typed data source default from the supplied Read context
- Rule: For a [typed data source][impl-data-source-timeout], declare a positive Read `Timeout` on the returned `sdk.ResourceFunc`, including delegated implementations. Use `5 * time.Minute` for a new ordinary lookup unless verified service requirements call for a different positive duration. Preserve existing positive defaults during maintenance or migration unless intentionally changing them. The managed Read ceiling does not apply.
- Rule: Check the declaration separately from the `ctx` supplied to data source Read. Preserve that context's remaining deadline and cancellation through helpers, requests, retries, pages and dependent calls ([IMPL-WF-007], [IMPL-WF-010]). Do not infer the callback deadline from a declaration or configured override, or reconstruct it inside the lookup to compensate for SDK dispatch.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-data-source.md`][guide-new-data-source] illustrates five minutes to allow for throttling. The [data source test][lookup-timeout-test] requires only Read, not a numeric limit. The [wrapper][lookup-wrapper] registers even a zero by pointer, so presence alone cannot establish a usable default. Compare [five minutes][lookup-inputs] with [a longer lookup sharing one context][lookup-timeout-long].
  - The [data source dispatch][lookup-apply] and [Read timeout lookup][plugin-sdk-timeout] distinguish the callback budget from the registered default. Reapplying a default can truncate a longer budget; copying a deadline alone loses the caller's cancellation.

<!-- Contract Rule References -->

[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007
[IMPL-WF-010]: ./IMPL-WF-010.md#impl-wf-010

<!-- Cross-Document Section Anchors -->

[impl-data-source-timeout]: ../../companions/implementation/implementation-lookup.md#impl-data-source-timeout

<!-- External Sources and Examples -->

[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[lookup-apply]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1073-L1100
[lookup-inputs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/relay/resources/relay_namespace/data_source.go#L102-L127
[lookup-timeout-long]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/linux_function_app/data_source.go#L323-L365
[lookup-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L32-L66
[lookup-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_data_source.go#L51-L59
[plugin-sdk-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L552-L583

<!-- IMPL-WF-007C-EOF -->
