Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-011-EOF` as the final marker.

<a name="impl-schema-011"></a>

### IMPL-SCHEMA-011: Flatten new single-property `MaxItems: 1` blocks unless the service team confirms more fields are coming
- Rule: For a new [singleton wrapper][azure-flatten-example], including one added to an existing resource, expose its single configurable property directly on the parent. Count independent Terraform inputs, not SDK members. Preserve the property's own type and cardinality and construct any required Azure object in the mapping.
- Rule: If the service team has confirmed more fields are coming to that block, keep it and explain that confirmation in a short inline schema comment ([IMPL-CODE-001]). A possible future use or the SDK shape alone does not qualify.
- Rule: A switch users can change while retaining the same settings is an independent input, not a derived value. Preserve both choices ([IMPL-SCHEMA-015]). Do not collapse repeated blocks or rewrite shipped paths during maintenance, package moves or SDK conversions. Assess intentional configuration and state changes under [IMPL-SCHEMA-019] and [IMPL-SCHEMA-018].
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Flattening nested properties` requires flattening or the documented service-team exception. Compare a [flag on its parent][schema-wrapper-flag], a [confirmed expansion][schema-wrapper-expansion] and [independent settings][schema-wrapper-settings].
  - [`guide-breaking-changes.md`][guide-breaking-changes] treats requiring users to rewrite valid configuration as a breaking change.

<!-- Contract Rule References -->

[IMPL-CODE-001]: ./IMPL-CODE-001.md#impl-code-001
[IMPL-SCHEMA-015]: ./IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-SCHEMA-018]: ./IMPL-SCHEMA-018.md#impl-schema-018
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[azure-flatten-example]: ../../companions/implementation/azure-patterns.md#azure-flatten-example

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[schema-wrapper-expansion]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/recoveryservices/resources/backup_policy_vm/r_schema.go#L49-L60
[schema-wrapper-flag]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/kubernetes_cluster/r_schema.go#L1504-L1516
[schema-wrapper-settings]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_firewall_policy/r_schema.go#L410-L427

<!-- IMPL-SCHEMA-011-EOF -->
