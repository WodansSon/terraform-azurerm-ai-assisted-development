Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-001-EOF` as the final marker.

<a name="impl-schema-001"></a>

### IMPL-SCHEMA-001: Schema requirements must match real behavior
- Rule: `Required`, `Optional`, `Computed`, and validation behavior must reflect real API requirements and established provider conventions.
- Rule: Do not change requiredness, defaults, or accepted values without evidence. An organization's policy alone does not establish a provider requirement. Check the effect on existing resources, including replacement, before introducing a default or narrowing validation ([IMPL-SCHEMA-019]).
- Rule: For [compliance controls][security-compliance-checks], validate the target operation's supported settings and prerequisites. Distinguish a configured control from an assessment result. Preserve the reported status and its scope without inferring broader compliance or noncompliance.
- Rule: For [encryption and TLS settings][security-encryption], distinguish a service guarantee, a provider default, and an explicit user choice for each layer and operation.
- Rule: For [network inputs][security-network], verify the accepted schemes, address forms, and port syntax for each field before selecting a validator. Distinguish what a rule matches from what it does. A source prefix alone does not establish that a rule grants access.
- Rule: For [location and data placement][security-residency], distinguish deployment location, configured replicas, backup settings, and service-reported locations where applicable. Enforce only verified constraints for the target service, operation, and Azure environment. Normalizing or validating a location name does not establish service availability, data residency, or sovereignty.
- Rule: For [path inputs][security-paths], trace the consumer before choosing validation. Preserve supported local file paths and use the service's syntax for remote names. If local file access must stay within a designated directory, enforce that boundary at the file operation on the supported platforms. A string check alone does not establish filesystem containment.
- Rule: Prefer `Optional` with a schema `Default` for a consistent service default. When `Optional` + `Computed` is necessary, for example for a location-dependent default or a compatibility alias, put a `// NOTE: O+C ` comment explaining why between `Optional` and `Computed`. Preserve shipped behavior under [IMPL-SCHEMA-019].
- Rule: In managed Create, use the effective value for required inputs and intentional schema defaults. For [optional scalar inputs][impl-create-presence], compare omission with each accepted zero value (`false`, `0`, `""`) in the serialized request. A nonzero check suffices only when zero cannot be configured or has the same effect as omission. Neither `GetOk` nor a decoded scalar alone distinguishes a meaningful zero from omission.
- Rule: When presence matters, use `pluginsdk.IsExplicitlyNullInConfig` for a declared top-level field with known, available configuration and a known field value. Pass `metadata.ResourceData` in typed Create or `d` in untyped Create. Use the decoded model or `d.Get` for the value, not as evidence of presence. For nested paths, potentially unknown inputs or a checkout without this helper, use [guarded Plugin SDK traversal][azure-raw-config]. Return lookup failures or unresolved required decisions before writing. Keep write-only retrieval under [IMPL-SCHEMA-017].
- Rule: Distinguish omission on Create from [removal after configuration][schema-optional-computed]. With prior state, an omitted `Optional` + `Computed` argument can retain its previous value without calling Update. Establish whether omission relinquishes management, requires an explicit clear to change the value, or promises a reset. Do not turn retention into a reset on an unrelated edit.
- Rule: For a promised in-place reset, make removal alone plan the transition from a non-default value. If the SDK retains the old value and the applicable default is known, use guarded `CustomizeDiff` and `SetNew` under [IMPL-SCHEMA-013] unless equivalent planning already exists. Apply the planned value in Update and report the actual result in Read. Checking raw omission only inside Update cannot trigger it. Verify coverage under [TEST-PATTERN-002].
- Rule: On managed Read and import, report the current effective value of each recoverable field in its Terraform representation. Do not substitute configuration or a schema default for a different remote value. Include service-selected `Optional` + `Computed` values and computed outputs. Apply [IMPL-SCHEMA-008] to omission-equivalent defaults.
- Rule: Establish [ownership by key or property][impl-read-ownership] from the resource's supported behavior. For a fully managed map, include external additions and changes and drop deleted keys, even with no prior state. For mixed ownership, exclude verified internal metadata from the configurable field and map separately exposed outputs to their own fields. Neither prior keys nor configuration alone defines ownership. Leave reconciliation and `ignore_changes` to Terraform.
- Rule: Compare related variants by supported behavior. Align validation, conditional requirements and defaults where the constraints match. Preserve verified API, platform or mode differences. A shared field name does not establish parity, and different `CustomizeDiff` implementations alone do not establish a defect.
- Rule: When a verified capability or parent setting excludes a requested combination, validate the combination rather than silently dropping the request or substituting `false`. Check the resulting configuration even when only the tier or parent changes. Apply [IMPL-SCHEMA-013] to unresolved inputs and [IMPL-SCHEMA-008] to omission and removal.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] covers adding a property with a default. The provider preserves an [additional encryption layer][encryption-layer] during a [key change][encryption-key-change]. Compare [default key selection][default-key] with a [required key source][required-key].
  - The [single-choice TLS validator][single-tls-version] and [multi-choice TLS validator][multiple-tls-versions] default to the same protocol version.
  - [`schema-design-considerations.md`][schema-design-considerations] calls for matching IP, port, and URI validators. Compare [two URI roles in one block][uri-roles], a [single port][single-port], and a [deny rule with wildcard addresses and ports][wildcard-rule].
  - [`guide-new-resource.md`][guide-new-resource] explains location normalization on Read. [Location validation][location-validation] is best effort. Compare [explicit replication locations][replication-locations] and [backup redundancy][backup-redundancy] with [computed location outputs][computed-locations].
  - Compare an [optional retention policy][retention-policy], [profile prerequisites][profile-prerequisites], and a [computed assignment status][assignment-status]. Each describes a different operation, not a general regulatory check.
  - The [provider schema][file-schema] and [Create path][file-create] distinguish a remote directory from a local source file. Go documents the difference between [lexical checks][lexical-paths] and [rooted file access][rooted-access].
  - [`best-practices.md`][best-practices] under `Setting Properties to Optional + Computed` describes alternatives, justified uses, the explanatory comment, and the difference between omission and explicit clearing. Tracing the plan separately is a toolkit safeguard.
  - The Plugin SDK can suppress a [removed computed scalar][update-omission] and treat an [empty computed string][update-empty-string] as unset. Compare the provider's [tier-specific planned reset][update-reset] with [intentional collection retention and explicit clearing][update-retention]. These are distinct supported behaviors, not a universal reset requirement.
  - Compare [ordinary tags and effective storage settings][read-values] with a [relationship written as a tag][read-link-write] and [read into its own field][read-link-state]. The [SDK map diff][read-map-diff] can only plan removal of extra keys visible in refreshed state. [Raw configuration][read-raw-config] may be unavailable.
  - The [Plugin SDK getter][plugin-sdk-get-ok] excludes zero values. The provider's [null check][explicitly-null-config] tests a single raw configuration key, not knownness or a nested path. A [Create mapping][create-presence] uses it before assigning an optional number. Selecting this helper for known top-level inputs is a toolkit convention.
  - [`schema-design-considerations.md`][schema-design-considerations] ties validation to accepted API inputs. The [Linux][linux-schema] and [Windows][windows-schema] schemas use different `computer_name` validators and different `admin_password` constraints.

<!-- Contract Rule References -->

[IMPL-SCHEMA-008]: ./IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-013]: ./IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019
[TEST-PATTERN-002]: ../../contracts/testing.md#test-pattern-002

<!-- Cross-Document Section Anchors -->

[azure-raw-config]: ../../companions/implementation/azure-patterns.md#azure-raw-config
[impl-create-presence]: ../../companions/implementation/implementation-guide.md#impl-create-presence
[impl-read-ownership]: ../../companions/implementation/implementation-guide.md#impl-read-ownership
[schema-optional-computed]: ../../companions/implementation/schema-patterns.md#schema-optional-computed
[security-compliance-checks]: ../../companions/implementation/security-compliance.md#security-compliance-checks
[security-encryption]: ../../companions/implementation/security-compliance.md#security-encryption
[security-network]: ../../companions/implementation/security-compliance.md#security-network
[security-paths]: ../../companions/implementation/security-compliance.md#security-paths
[security-residency]: ../../companions/implementation/security-compliance.md#security-residency

<!-- External Sources and Examples -->

[assignment-status]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/policy/resources/policy_virtual_machine_configuration_assignment/data_source.go#L63
[backup-redundancy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cosmos/resources/cosmosdb_account/r_expand.go#L170
[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[computed-locations]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L739
[create-presence]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_diagnostic/r_create.go#L55-L61
[default-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_expand.go#L48
[encryption-key-change]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_update.go#L125
[encryption-layer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L667
[explicitly-null-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/pluginsdk/explicitly_null_config.go#L11-L21
[file-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_share_file/r_create.go#L93
[file-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_share_file/resource.go#L33
[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[lexical-paths]: https://pkg.go.dev/path/filepath#IsLocal
[linux-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/resources/linux_virtual_machine/r_schema.go
[location-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/location/validation.go#L18
[multiple-tls-versions]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/servicebus/resources/servicebus_namespace/r_schema.go#L101
[plugin-sdk-get-ok]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L190-L220
[profile-prerequisites]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/databricks/resources/databricks_workspace/resource.go#L98
[read-link-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_standard_web_test/r_flatten.go#L25-L43
[read-link-write]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/applicationinsights/resources/application_insights_standard_web_test/r_create.go#L56-L60
[read-map-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1533-L1570
[read-raw-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_data.go#L725-L744
[read-values]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_read.go#L92-L111
[replication-locations]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/cosmos/resources/cosmosdb_account/r_create.go#L59
[required-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_encryption_scope/r_schema.go#L33
[retention-policy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L462
[rooted-access]: https://pkg.go.dev/os#Root
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[single-port]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/loadbalancer/resources/lb_probe/r_schema.go#L38
[single-tls-version]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/storage/resources/storage_account/r_schema.go#L274
[update-empty-string]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L583-L601
[update-omission]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1745-L1753
[update-reset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/resource.go#L95-L119
[update-retention]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/network_security_group/resource_test.go#L67-L106
[uri-roles]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/monitor/resources/monitor_action_group/r_schema.go#L184
[wildcard-rule]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/network/resources/network_security_rule/resource_test.go#L261
[windows-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/compute/resources/windows_virtual_machine/r_schema.go

<!-- IMPL-SCHEMA-001-EOF -->
