Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-009-EOF` as the final marker.

<a name="impl-schema-009"></a>

### IMPL-SCHEMA-009: Enforce verified collection bounds with `MinItems` and `MaxItems`
- Rule: For each configurable Plugin SDK list or set, apply the [item limits][schema-cardinality] verified for that field and operation. Set `MinItems` for a positive minimum and `MaxItems` for a positive maximum, independently. For a fixed positive count, set both to that count. For an optional singleton block, set only `MaxItems: 1`. Do not invent a missing limit or duplicate native checks with custom validation.
- Rule: Distinguish omission from a supplied empty list. `Required` alone does not reject an empty primitive list. Keep optional inputs omissible and verify whether an explicit empty list is valid before imposing a positive minimum. Check block contents separately under [IMPL-SCHEMA-010] and collection type under [IMPL-SCHEMA-009A].
- Rule: Set neither bound on computed-only outputs. Do not require input bounds on historical state-upgrader schemas or rely on them to limit Azure responses ([IMPL-WF-001C]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] bases both limits on API constraints. Compare an [optional pair][schema-cardinality-pair] with a [minimum only][schema-cardinality-minimum]. [`guide-state-migrations.md`][guide-state-migrations] permits omitting both from the prior schema.
  - The Plugin SDK [checks known lengths][plugin-sdk-list-bounds] and [rejects bounds on computed-only fields][plugin-sdk-computed-bounds]. An optional block's [Core minimum][plugin-sdk-core-bounds] can be zero even when the provider checks a supplied block count.

<!-- Contract Rule References -->

[IMPL-SCHEMA-009A]: ./IMPL-SCHEMA-009A.md#impl-schema-009a
[IMPL-SCHEMA-010]: ./IMPL-SCHEMA-010.md#impl-schema-010
[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c

<!-- Cross-Document Section Anchors -->

[schema-cardinality]: ../../companions/implementation/schema-collections.md#schema-cardinality

<!-- External Sources and Examples -->

[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[plugin-sdk-computed-bounds]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1167-L1174
[plugin-sdk-core-bounds]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/core_schema.go#L213-L234
[plugin-sdk-list-bounds]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L2098-L2125
[schema-cardinality-minimum]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/domainservices/resources/active_directory_domain_service_trust/r_schema.go#L34-L42
[schema-cardinality-pair]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/datafactory/resources/data_factory_integration_runtime_azure_ssis/r_schema.go#L182-L191
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md

<!-- IMPL-SCHEMA-009-EOF -->
