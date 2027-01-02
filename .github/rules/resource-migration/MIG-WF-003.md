Part of the [owning contract](../../contracts/resource-migration.md). Read this rule to EOF and verify `MIG-WF-003-EOF` as the final marker.

<a name="mig-wf-003"></a>

### MIG-WF-003: Map each behavior, then implement only the authorized migration

- Example: [Azure client mapping across modes][migration-client-map]
- Before writing, map each applicable baseline outcome and caller to its destination and verification method. Explain Terraform SDK adaptations from the actual wrapper. Stop for a missing behavioral equivalent, an unexplained difference or a pre-existing problem that prevents a compliant migration. Obtain a decision before changing behavior.
- For a typed destination, map declarations to their files under [IMPL-WF-001E], not one source file to one destination file. For an untyped destination, expose `RegisterResource()` from the package, keep the `SupportedResources()` key and preserve callback ownership, explicit refresh and timeout selection. Do not introduce a typed receiver or model.
- In every mode, evaluate each operation using the legacy Microsoft Azure SDK or Kermit under [IMPL-WF-006A]. Where the checkout supports an equivalent operation at the existing API version, migrate it to the supported replacement. Reuse configured clients and preserve unrelated callers.
- Keep supported clients. If the client or its support is unknown, or replacement requires an API upgrade or broader changes, stop before editing and identify the missing evidence or prerequisite. Handle API upgrades separately under [IMPL-WF-006]. If no equivalent exists, retain the existing operation and report the limitation only if retention is permitted; otherwise stop.
- Map each original consumer to its replacement or retained dependency. Remove code only when the migration has eliminated its last use and the required behavior is accounted for. Keep shared dependencies and leave unrelated code alone. If ownership or usage is uncertain, preserve the code and report the gap. For generated code, change the owning input and regenerate under [IMPL-WF-001D].
- Rebind every existing List use of the parent, including result construction. A migration does not create a new Terraform type. Do not add missing List or Resource Identity support. A feasible List retrofit is separate work under [IMPL-WF-002A].
- Apply the selected map, including required registration, generated outputs, dependent bindings and test adaptations. Preserve existing work. If an unexpected dependency expands scope, stop before expanding the edit. Report unrelated defects separately. Do not convert a lookup, add capabilities, rename fields or modernize unrelated code as a side effect.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [typed Create wrapper][create-wrapper] calls Read on success. Copying the old explicit refresh can produce two reads even when the operation names and schema match.
  - Compare a [legacy Read][legacy-read] with its [replacement][replacement-read]. The client and request arguments changed independently of the Terraform callback model. That change also switched API versions; it does not authorize an upgrade here. Applying client migration to every mode is a toolkit safeguard, not a requirement for every contributor's package move.
  - A [Kermit Read][kermit-read] moved to a [HashiCorp data plane client][kermit-replacement] at the same API version. The [service builder][kermit-wiring] kept both clients. Checking the call rather than removing every Kermit import protects other operations.
  - In a [client replacement][client-cleanup], the resource, lookup and acceptance test all switched before the old client could be removed. Checking the resource alone would miss two consumers.

<!-- Contract Rule References -->

[IMPL-WF-001D]: ../implementation/IMPL-WF-001D.md#impl-wf-001d
[IMPL-WF-001E]: ../implementation/IMPL-WF-001E.md#impl-wf-001e
[IMPL-WF-002A]: ../implementation/IMPL-WF-002A.md#impl-wf-002a
[IMPL-WF-006]: ../implementation/IMPL-WF-006.md#impl-wf-006
[IMPL-WF-006A]: ../implementation/IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[migration-client-map]: ../../companions/resource-migration/resource-migration.md#migration-client-map

<!-- External Sources and Examples -->

[client-cleanup]: https://github.com/hashicorp/terraform-provider-azurerm/commit/21db8b3e82ba22636ecebe0a5ed86f20c858f000
[create-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L57-L66
[kermit-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/c16e19c03b2692893ec7fcb8d81f742a44acbd82/internal/services/keyvault/key_vault_key_resource.go#L510-L513
[kermit-replacement]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a57ab070b58e54b4d6002231ac6998f662bf84b4/internal/services/keyvault/key_vault_key_resource.go#L513-L518
[kermit-wiring]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a57ab070b58e54b4d6002231ac6998f662bf84b4/internal/services/keyvault/client/client.go#L56-L74
[legacy-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/8d54037e56f5d93ce83e6818408da0d725dbc11b/internal/services/cdn/cdn_frontdoor_endpoint_resource.go#L124-L133
[replacement-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/21db8b3e82ba22636ecebe0a5ed86f20c858f000/internal/services/cdn/cdn_frontdoor_endpoint_resource.go#L125-L135

<!-- MIG-WF-003-EOF -->
