Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002H-EOF` as the final marker.

<a name="impl-wf-002h"></a>

### IMPL-WF-002H: Rebuild typed managed Read state and preserve only necessary values
- Rule: When authoring an ordinary typed managed Read for a new resource or an explicit conversion to `sdk.Resource`, start with a [fresh output model][impl-read-state]. Source identifying fields from the parsed ID ([IMPL-SCHEMA-006B]). Populate the remaining fields from the current authoritative results. Do not decode existing state into the output model as a starting point.
- Rule: Carry forward a value only when it belongs in state, still applies in the current mode and Read cannot reconstruct it. Decode into a separate model only when needed and copy just those fields. Check the effective `ResourceData` before overwriting it, including values saved during Create or Update ([IMPL-WF-002F]). On import without a saved value, do not invent one. `Sensitive` alone does not establish masking. Preserve the applicable version trigger, never the write-only input ([IMPL-SCHEMA-017]).
- Rule: Refresh authoritative values including `false`, `0` and empty results. When omission means removal, clear the old value using the schema's absent representation. Do not infer removal or masking from a nil pointer alone. Return failures and incomplete required results under [IMPL-WF-002G] rather than substituting saved state. Resolve unclear semantics under [IMPL-EVID-002].
- Rule: Apply [IMPL-SCHEMA-001] to [managed and computed values][impl-read-ownership] before encoding. An empty previous map does not distinguish an ordinary refresh from a fresh import.
- Rule: Stop on decode or encode errors ([IMPL-ERR-001]). Verify the final writer under [IMPL-WF-001C]. The fresh model is an authoring standard, not a merge requirement. Preserve equivalent existing mappings, including delegated helpers, field-specific reads and decoded output models that refresh or clear every authoritative field.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] illustrates a fresh Read model. Compare a [generated output][read-output] with [mode-dependent preservation][read-masked]. The [decoder][read-decode] reads effective values; the [encoder][read-encode] calls `Set` for serialized keys, including [nil pointers][read-nil].

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-006B]: ./IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002F]: ./IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g

<!-- Cross-Document Section Anchors -->

[impl-read-ownership]: ../../companions/implementation/implementation-guide.md#impl-read-ownership
[impl-read-state]: ../../companions/implementation/implementation-guide.md#impl-read-state

<!-- External Sources and Examples -->

[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[read-decode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_decode.go#L52-L78
[read-encode]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L17-L37
[read-masked]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace_named_value/r_read.go#L30-L63
[read-nil]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource_encode.go#L241-L244
[read-output]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account_local_user/r_read.go#L31-L48

<!-- IMPL-WF-002H-EOF -->
