Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-007B-EOF` as the final marker.

<a name="impl-wf-007b"></a>

### IMPL-WF-007B: Use the untyped managed Create timeout
- Rule: Declare a positive `pluginsdk.ResourceTimeout.Create` on the registered resource. Preserve the existing positive default during maintenance or migration unless intentionally changing it. Use `30 * time.Minute` when supplying a missing ordinary default unless verified service requirements call for another duration.
- Rule: In [untyped Create][impl-untyped-create-timeout], use `ctx, cancel := timeouts.ForCreate(meta, d)` and `defer cancel()`. Preserve an existing shared selector such as `timeouts.ForCreateUpdate(meta, d)` when the registered Create path selects the effective Create timeout and releases the context. Compare distinct Create, Update and Read overrides; equal defaults do not establish which operation supplies the deadline.
- Rule: Keep prerequisite GETs and readiness checks within Create under [IMPL-WF-007]. After success, return the explicit lifecycle Read result under [IMPL-WF-002F]. Read may establish its own Read timeout; do not impose the typed wrapper's remaining Create deadline on it.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`best-practices.md`][best-practices] directs untyped callbacks to pass `meta` to the [provider helpers][untyped-timeouts], which bind the operation timeout to Terraform cancellation and require the caller to cancel. [`guide-resource-identity.md`][guide-resource-identity] illustrates separate Create and Read contexts.
  - Compare [direct Create][untyped-create-timeout] with a [shared selector][untyped-shared-timeout] after the [Plugin SDK marks the new resource][untyped-new-resource]. The latter [returns Read][untyped-create-read], which [selects Read time][untyped-read-timeout].
  - The [provider test][create-timeout-test] checks presence. A nonpositive [selected duration][plugin-sdk-timeout] expires immediately. Positivity and the ordinary [30-minute default][guide-new-resource] are toolkit safeguards, not a universal duration requirement.

<!-- Contract Rule References -->

[IMPL-WF-002F]: ./IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007

<!-- Cross-Document Section Anchors -->

[impl-untyped-create-timeout]: ../../companions/implementation/implementation-deadlines.md#impl-untyped-create-timeout

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[create-timeout-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/provider_test.go#L68-L91
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[plugin-sdk-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L552-L583
[untyped-create-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_create.go#L139
[untyped-create-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_group/r_create.go#L28
[untyped-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L976-L980
[untyped-read-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_read.go#L20
[untyped-shared-timeout]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/resources/policy_definition/r_create.go#L29
[untyped-timeouts]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/timeouts/determine.go

<!-- IMPL-WF-007B-EOF -->
