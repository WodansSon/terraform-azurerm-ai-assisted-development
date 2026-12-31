Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-009A-EOF` as the final marker.

<a name="impl-schema-009a"></a>

### IMPL-SCHEMA-009A: Prefer lists for new collections
- Rule: When choosing [a list or set][schema-collections] for a new Plugin SDK field, use `TypeList` unless the supported Terraform behavior requires set semantics that a list cannot provide. This includes new fields on existing resources. Unordered API results, independent items or a uniqueness constraint alone do not justify `TypeSet`. Check for a stable order compatible with configuration and refresh. If duplicates must be rejected, validate them rather than silently coalescing them.
- Rule: Use `TypeSet` only for necessary membership semantics. Verify what makes two members distinct, including normalization, nested fields and any custom set function. Check that supported distinct values survive and equivalent ones coalesce. Preserve shipped collection types and membership during maintenance and SDK or layout conversions unless an explicit schema migration addresses compatibility.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The list preference is a toolkit choice. The [Plugin SDK][plugin-sdk-set-key] selects a custom or default set function. Its [default nested key][plugin-sdk-set-fields] skips computed-only children when configurable children exist. [`guide-state-migrations.md`][guide-state-migrations] preserves the old type, elements and custom set function in the prior schema.
  - The [SDK schema check][plugin-sdk-list-validation] rejects collection-level validators. A list keeps duplicates visible to `CustomizeDiff`. Mongo Cluster [validates each string][read-feature-list] and [rejects repeated strings][read-feature-uniqueness] separately. Machine Learning Registry [checks normalized locations][read-region-uniqueness] within blocks.
  - Front Door Batch Rule Set [checks rule names and order values for uniqueness][read-rule-uniqueness] while preserving declaration order. Its [acceptance tests][read-rule-validation] expect errors for duplicate names, duplicate orders and out-of-order blocks.

<!-- Cross-Document Section Anchors -->

[schema-collections]: ../../companions/implementation/schema-collections.md#schema-collections

<!-- External Sources and Examples -->

[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[plugin-sdk-list-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1189-L1194
[plugin-sdk-set-fields]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/serialize.go#L90-L120
[plugin-sdk-set-key]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L519-L538
[read-feature-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_schema.go#L96-L105
[read-feature-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mongocluster/resources/mongo_cluster/r_schema.go#L343-L352
[read-region-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/machinelearning/resources/machine_learning_registry/r_schema.go#L149-L163
[read-rule-uniqueness]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/definition.go#L997-L1025
[read-rule-validation]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_batch_rule_set/resource_test.go#L515-L533

<!-- IMPL-SCHEMA-009A-EOF -->
