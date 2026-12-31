Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-020-EOF` as the final marker.

<a name="impl-schema-020"></a>

### IMPL-SCHEMA-020: Distinguish invalid configurations from replacement and in-place updates
- Rule: For each affected managed-resource argument, establish whether the resulting configuration is valid on Create. Reject an invalid combination through the applicable validation ([IMPL-SCHEMA-001], [IMPL-SCHEMA-005]). Replacement cannot make it valid. Do not return an error in `CustomizeDiff` or Update merely because a valid configuration requires recreation.
- Rule: For Plugin SDK resources, including typed wrappers, use `ForceNew: true` on an argument when every change requires recreation. If only some changes do, request [conditional replacement][impl-replacement] in `CustomizeDiff` for those transitions only. For a write-only input, evaluate its version trigger and supported source switches under [IMPL-SCHEMA-017], not `ForceNew` on the input. Verify both directions, removal, unchanged inputs and changes to related fields against the actual operation and supported provider behavior.
- Rule: If any supported transition is in place, the registered resource must expose Update and apply every such transition, including the in-place direction of a conditional replacement. Otherwise omit Update; do not add a no-op method. Computed-only outputs do not require Update. For `Optional` + `Computed`, trace an explicit change separately from omission under [IMPL-SCHEMA-001]. Passing schema validation does not prove the plan can be applied.
- Rule: Use a callback that receives the evidence the decision needs. Apply [IMPL-SCHEMA-013] to unknowns and configuration presence. Distinguish an existing object from a plan without prior state, including the second diff after replacement. Request replacement on a changed key and propagate errors from direct `ForceNew` calls.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] requires replacement or Update coverage and illustrates a valid one-way, capacity-dependent transition with `metadata.ResourceDiff.ForceNew`. [`best-practices.md`][best-practices] explains why unresolved inputs cannot be judged by decoded zero values.
  - The [typed callback][diff-callback], [predicate signatures][diff-predicates] and [Plugin SDK replacement behavior][sdk-replacement] explain the receiver and changed-key checks.
  - Compare [replacement-only arguments][update-immutable] with the [optional Update interface][update-interface]. The [SDK validator][update-validation] rejects a superfluous Update but skips computed fields when checking for a missing one. An in-place [apply without Update][update-apply] fails. The SDK [rejects ForceNew on write-only inputs][update-write-only].

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-005]: ./IMPL-SCHEMA-005.md#impl-schema-005
[IMPL-SCHEMA-013]: ./IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017

<!-- Cross-Document Section Anchors -->

[impl-replacement]: ../../companions/implementation/implementation-guide.md#impl-replacement

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[diff-callback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/sdk/wrapper_resource.go#L136
[diff-predicates]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tf/pluginsdk/customize_diff.go#L19
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[sdk-replacement]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_diff.go#L336
[update-apply]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L977-L991
[update-immutable]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_hybrid_runbook_worker/r_schema.go#L12-L56
[update-interface]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L127-L139
[update-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1219-L1244
[update-write-only]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L967-L973

<!-- IMPL-SCHEMA-020-EOF -->
