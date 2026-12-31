Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-006-EOF` as the final marker.

<a name="impl-schema-006"></a>

### IMPL-SCHEMA-006: Normalize resource IDs before setting them into state
- Example: [Canonical state and returned IDs][impl-ids]
- Rule: Choose the parser by the ID's source, not the lifecycle operation. Use the normal typed validator and parser for configured IDs and preserve the registered importer's input checks. Do not relax user input validation to handle Azure response casing. Parse canonical state with the normal typed parser.
- Rule: For ARM IDs consumed from Azure responses, including during import, refresh and List, use the matching SDK or `commonids` `Parse...IDInsensitively` helper or verified equivalent. Check static segment casing on full IDs, nested ID properties and separately parsed scopes. Pass the normalized typed ID into any identity mapping. Individual identity values such as names are not ARM IDs. A state migration correcting known legacy casing can use the same tolerant parsing on the affected stored value.
- Rule: Propagate parse failures. Write the typed helper's canonical `.ID()` to state. For outbound requests, pass the constructed or parsed typed ID to the client, or its `.ID()` when a string is required. Do not compare, store or forward raw Azure ID strings in place of parsing, or lowercase user-supplied names to normalize static segments.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-ids.md`][guide-resource-ids] requires typed normalization of Azure properties and scopes. Its example parser spelling alone does not prove casing tolerance. Compare [Read from state][read-state-id] with [List from Azure][list-azure-id] for the same ID type.
  - The [vendored ID helpers][id-helpers] use strict parsing for validation and expose a separate insensitive parser for API responses. The [identity importer][identity-importer] parses a supplied ID with `false`; a [legacy state upgrade][state-id-upgrade] explicitly repairs historical casing.

<!-- Cross-Document Section Anchors -->

[impl-ids]: ../../companions/implementation/implementation-guide.md#impl-ids

<!-- External Sources and Examples -->

[guide-resource-ids]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md
[id-helpers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/vendor/github.com/hashicorp/go-azure-helpers/resourcemanager/commonids/storage_account.go
[identity-importer]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/tf/pluginsdk/imports.go
[list-azure-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/list.go#L75
[read-state-id]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/appservice/resources/service_plan/r_read.go#L22
[state-id-upgrade]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group_template_deployment/migration/resource_group_template_deployment_v0_to_v1.go

<!-- IMPL-SCHEMA-006-EOF -->
