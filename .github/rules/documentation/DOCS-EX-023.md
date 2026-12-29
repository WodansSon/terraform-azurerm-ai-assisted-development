Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-023-EOF` as the final marker.

<a name="docs-ex-023"></a>

### DOCS-EX-023: List-resource examples must demonstrate list queries
- Example: [List][docs-list]
- **Scope**: list-resource docs under `website/docs/list-resources/**`.
- **Rule**: Use `list "azurerm_<name>" "example"` for the documented query, not `resource` or `data`. Demonstrate the intended scopes, including default subscription-wide and narrowed queries where supported.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] under `Add documentation for this List Resource`
  - The upstream example there uses `list "azurerm_network_profile" "example"` blocks and shows multiple query-scope examples for the list resource

<!-- Cross-Document Section Anchors -->

[docs-list]: ../../companions/documentation/list.md#docs-list

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md

<!-- DOCS-EX-023-EOF -->
