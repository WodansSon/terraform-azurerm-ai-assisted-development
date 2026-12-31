Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002E-EOF` as the final marker.

<a name="impl-wf-002e"></a>

### IMPL-WF-002E: Match List queries to the managed resource and Azure scope
- Rule: When adding or changing a List or migrating its parent, verify `Metadata` names the registered managed resource and `ResourceFunc()` supplies that resource's schema and identity schema. Check registration under [IMPL-WF-001D] separately.
- Rule: Choose the [query schema][impl-list-scope] from the actual enumeration operations, not the depth of the ID. For parent-only listing, require and parse the immediate parent ID, list directly beneath it and omit `subscription_id` and `resource_group_name`. For subscription and group listing, honor the provider subscription, explicit override and group restriction. Expose only supported scopes and apply every advertised filter.
- Rule: Trace each result through ID parsing ([IMPL-SCHEMA-006]), shared Read mapping ([IMPL-WF-001C]), identity and encoding. Return the correct identity and the resource state promised by the query. If a summary omits needed values, obtain them before encoding. Apply [IMPL-WF-010] to pagination, deferred requests, diagnostics and early termination.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-list-resource.md`][guide-list-resource] shows typed and untyped wrappers, scope selection, shared flattening and encoding. `Handling List for Sub-resources` covers parent-only queries. The [wrapper][list-schema] supplies the default query schema and extracts both parent schemas.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006]: ./IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-001D]: ./IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-010]: ./IMPL-WF-010.md#impl-wf-010

<!-- Cross-Document Section Anchors -->

[impl-list-scope]: ../../companions/implementation/implementation-guide.md#impl-list-scope

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[list-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/sdk/list_resource.go#L39

<!-- IMPL-WF-002E-EOF -->
