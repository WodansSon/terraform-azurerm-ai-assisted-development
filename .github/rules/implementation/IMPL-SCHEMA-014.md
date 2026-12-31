Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-014-EOF` as the final marker.

<a name="impl-schema-014"></a>

### IMPL-SCHEMA-014: Use full words separated by underscores for new public Terraform names and preserve shipped keys
- Rule: For write-only arguments and their triggers, retain the provider suffixes `_wo` and `_wo_version` under [IMPL-SCHEMA-017]. Apply the naming check separately to the base name.
- Rule: Compare each registered Terraform surface and schema path before and after the change. Preserve shipped keys exactly during maintenance, SDK conversions and package moves, even if abbreviated or missing underscores. A new file or model tag does not make a key new. For an intentional rename, preserve compatibility under [IMPL-SCHEMA-019] and apply the new-name rules to the replacement.
- Rule: Use full words separated by underscores in [new public keys][schema-names], including arguments, blocks, nested fields and computed attributes on existing surfaces. Neither SDK spelling nor a shipped sibling justifies abbreviating or joining words. Keep established terms and suffixes such as `mtls_required`, `_id` and `_in_gb`. Do not rename Go identifiers or API properties.
- Rule: For a new reference to another Terraform-managed resource, identify the target and use its complete name without `azurerm_`, followed by `_id`. Expand verified abbreviations and separate distinct words even in the registered type's spelling. Preserve every meaningful qualifier. Apply a documented naming exception only within its scope ([IMPL-EVID-002]). If the target or wording is unclear, identify the missing evidence rather than guessing.
- Rule: When the Azure Portal or other primary user-facing Azure surface uses a materially clearer name than the REST API property, prefer that marketed or portal terminology in Terraform schema naming unless there is evidence that another surface is the better user anchor.
- Rule: For new numeric durations and sizes, use `_in_` followed by the Terraform unit, plural for time and singular for size. Omit the unit suffix for strings that carry their own units, including ISO 8601 durations.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-naming.md`][reference-naming] recommends full words and the full referenced name. The toolkit resolves a conflict in favour of full words, not literal prefix removal. The [same provider test][schema-name-reference] passes one ID to a shipped `loadbalancer_id` and a new `load_balancer_id` filter. [`guide-breaking-changes.md`][guide-breaking-changes] classifies property renames as breaking.
  - A maintainer requested `virtual_machine_size` for both the [replacement block][schema-name-resource] and the [data source][schema-name-lookup] despite the old `vm_sizes` spelling.
  - [`reference-naming.md`][reference-naming] under `General Property Naming Conventions` contrasts `timeout_in_seconds` and `data_storage_size_in_gb` with `duration = "12h"` and `time_to_live = "P1D"`.
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `Prefer Azure Portal terminology when it differs significantly from the REST API`
  - That guidance says users should be able to correlate Terraform configuration with the portal experience and should align with Azure CLI instead when the portal is not the primary experience

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-names]: ../../companions/implementation/schema-patterns.md#schema-names

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[reference-naming]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-naming.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[schema-name-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/pull/30260#discussion_r2590643303
[schema-name-reference]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loadbalancer/resources/lb_backend_address_pool/list_test.go#L62-L72
[schema-name-resource]: https://github.com/hashicorp/terraform-provider-azurerm/pull/30260#discussion_r2590605954

<!-- IMPL-SCHEMA-014-EOF -->
