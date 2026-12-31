Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-002-EOF` as the final marker.

<a name="impl-schema-002"></a>

### IMPL-SCHEMA-002: Order schema declarations by ID, then by field role
- Rule: For a typed or untyped resource or data source, trace the object's own ID through Create or Read to its [top-level arguments][schema-order]. Skip fixed segments and provider-supplied values. Count a composite parent ID as one argument. Do not promote unrelated references or filters by name.
- Rule: Declare the argument supplying the last user-specified ID segment first, then the remaining distinct ID arguments in path order from the root toward the child. If no argument supplies an ID segment, skip this group.
- Rule: Next place configurable `location` unless already listed, then the remaining required arguments alphabetically, then the remaining optional arguments alphabetically. An `Optional` + `Computed` field is an argument.
- Rule: Place computed-only fields after the arguments, in `Attributes()` for typed implementations. Sort them alphabetically.
- Rule: The `tags` exception applies to both SDKs. Place configurable `tags` last among arguments. In a data source, place computed-only `tags` last among computed fields.
- Rule: This is declaration order, not Go map iteration order. When adding a field to an existing schema, place the addition without reordering unrelated fields.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] and [`guide-new-data-source.md`][guide-new-data-source] specify the groups, last user-specified segment first and `tags` exceptions. The [resource][guide-new-fields-to-resource] and [data source][guide-new-fields-to-data-source] extension guides prohibit unrelated reordering.
  - The data source guide names `Attributes()` and applies the ordering to both SDKs. The [untyped equivalent][schema-order-tags] declares computed `zones` before `tags` in the same schema map.
  - The [resource][schema-order-resource] and [lookup][schema-order-lookup] declare the same parents in opposite orders. Root-to-child order for the remaining inputs is a toolkit tie-break, not a HashiCorp requirement. It keeps new declarations consistent with the documented ID path instead of depending on the nearest example.

<!-- Cross-Document Section Anchors -->

[schema-order]: ../../companions/implementation/schema-patterns.md#schema-order

<!-- External Sources and Examples -->

[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-fields-to-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-data-source.md
[guide-new-fields-to-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[schema-order-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet/data_source.go#L32-L46
[schema-order-resource]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet/r_schema.go#L24-L39
[schema-order-tags]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/public_ip/data_source.go#L135-L137

<!-- IMPL-SCHEMA-002-EOF -->
