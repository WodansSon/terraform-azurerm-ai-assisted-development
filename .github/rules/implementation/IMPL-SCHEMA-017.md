Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-017-EOF` as the final marker.

<a name="impl-schema-017"></a>

### IMPL-SCHEMA-017: Enforce write-only source choices and pair each input with a positive version trigger
- Rule: Mark ordinary password arguments and other fields that carry secrets, including computed results, `Sensitive: true`. Determine sensitivity from the value, not the field name alone. This [redacts normal Terraform output][schema-sensitive]; it does not encrypt or omit values in saved plans or state, or filter provider diagnostics.
- Rule: Distinguish redaction from non-persistence. On Terraform 1.11 or later, `WriteOnly` excludes the argument value from planned and stored resource state. Check separately for copies in other fields. Do not require `WriteOnly` solely because a field is sensitive, or require `Sensitive` on a write-only argument solely because the original field has it.
- Rule: When adding a write-only alternative to a sensitive argument, verify that the original is a user-supplied scalar, not `ForceNew`, `Computed`, a block or a map. Do not give a write-only argument a default or place it inside a set or a `Computed` block, including `Optional` plus `Computed`. Do not add write-only arguments to data sources or provider schemas. Follow the upstream recommendation to omit `PreferWriteOnlyAttribute`; it warns even on supported ordinary inputs.
- Rule: Determine [which value sources are allowed][schema-write-only] from the prior schema and target operation in each mode ([IMPL-SCHEMA-001]). Count configurable sources only, not a computed output or the version. For two alternatives make each `Optional`, prohibit configuring both and require one only in modes that need it. Do not infer the minimum from two `Optional` flags.
- Rule: Pair `<name>_wo` with an ordinary integer `<name>_wo_version`. If the write-only input is optional, make the trigger optional and require both or neither. Never make them conflict. For a required write-only input with no alternative, require both directly. Use `validation.IntAtLeast(1)` for a new trigger; SDK v2 can represent omission as zero. Apply [IMPL-SCHEMA-019] before tightening shipped validation.
- Rule: At the top level and through [singleton lists][schema-capabilities], use reciprocal `RequiredWith` for an optional pair. For an always-required choice, put the same `ExactlyOneOf` group containing both source paths on each alternative without separate conflicts. Otherwise use reciprocal `ConflictsWith` and enforce any conditional minimum separately. If a path crosses a repeated `TypeList`, replace those relationships with equivalent presence checks in `CustomizeDiff` for each element ([IMPL-SCHEMA-010], [IMPL-SCHEMA-013]). Never use one element to satisfy another's requirements.
- Rule: On Create and when the write-only input is selected for Update, retrieve it with `pluginsdk.GetWriteOnly(...)`. Return lookup errors immediately and check for null before conversion. On Read preserve the configured trigger, not the write-only value, including through the ordinary field.
- Rule: For [write-only updates][schema-write-only], use the effective change to the paired version, not the presence of a value, a change to the containing block or a comparison of the secret. A change between valid positive versions triggers rotation in either direction. Send the selected source on each switch. Removing the trigger when switching back must not overwrite the ordinary value with an empty write-only value.
- Rule: Check whether a containing block is present before reading a nested write-only path. If the block was removed, apply the supported removal behavior under [IMPL-PATCH-002] without reading its former child. A missing path is not a null scalar. Do not suppress getter errors to implement removal.
- Rule: Reading a value for validation does not authorize sending it. Do not resend a write-only input on unrelated changes. With an unchanged trigger, supply it only to an operation verified to require it, and verify that doing so cannot cause an unplanned rotation. A missing value in GET alone is not evidence of that requirement ([IMPL-EVID-002]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` covers passwords. HashiCorp distinguishes [sensitive display][sensitive-display] from [omitting values][omit-values]. The [SDK schema][sdk-schema] defines the flags separately.
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] shows optional alternatives, trigger pairing, validation and lifecycle handling. The note under `Adding Validation` recommends against adding the warning shown below it.
  - The [SDK clears write-only plan values][write-only-plan], but the [provider getter][write-only-get] reads raw configuration. The [SDK change check][update-changes] compares old and new values, not their numerical order. Compare [source selection][write-only-switch] and a [validation read][write-only-validation]. Checking the effect of resubmission is a toolkit safeguard.
  - The [raw path lookup][write-only-path] reports an absent path as an error. A [nested expander][write-only-nested] checks for an empty block before looking up its child. That guard does not establish when a service needs the value.
  - The choice of minimum follows the target, not a universal requirement for conflicts. Compare [required alternatives][required-alternatives], [optional alternatives][optional-alternatives] with a [mode-specific requirement][mode-specific-input], and a [required write-only input][required-write-only]. These are provider examples, not additional published requirements.
  - The SDK rejects [write-only defaults][write-only-defaults] and [set or computed parents][write-only-parents]. Its [path check][sdk-path-check] rejects relationships through repeated lists, not the scalar itself. Per-element validation is a toolkit safeguard; no equivalent repeated pair was found in the audited provider.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-010]: ./IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-SCHEMA-013]: ./IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-capabilities]: ../../companions/implementation/schema-patterns.md#schema-capabilities
[schema-sensitive]: ../../companions/implementation/schema-patterns.md#schema-sensitive
[schema-write-only]: ../../companions/implementation/schema-patterns.md#schema-write-only

<!-- External Sources and Examples -->

[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md
[mode-specific-input]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/mysql/resources/mysql_flexible_server/r_create.go#L75
[omit-values]: https://developer.hashicorp.com/terraform/language/manage-sensitive-data#omit-values-from-state-and-plan-files
[optional-alternatives]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/mysql/resources/mysql_flexible_server/r_schema.go#L41
[required-alternatives]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/keyvault/resources/key_vault_secret/r_schema.go#L26
[required-write-only]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/search/resources/search_service_datasource_blob/r_schema.go#L44
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[sdk-path-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1210
[sdk-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L390
[sensitive-display]: https://developer.hashicorp.com/terraform/plugin/best-practices/sensitive-state#using-sensitive-flag-functionality
[update-changes]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L233-L274
[write-only-defaults]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1018-L1028
[write-only-get]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/pluginsdk/write_only.go#L15-L25
[write-only-nested]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/iothub/resources/iothub_device_update_instance/r_create.go#L89-L108
[write-only-parents]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1099-L1107
[write-only-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L751-L804
[write-only-plan]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/grpc_provider.go#L1222-L1225
[write-only-switch]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/horizondb/resources/horizondb_cluster/r_update.go#L117-L138
[write-only-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/postgres/resources/postgresql_flexible_server/r_update.go#L37-L61

<!-- IMPL-SCHEMA-017-EOF -->
