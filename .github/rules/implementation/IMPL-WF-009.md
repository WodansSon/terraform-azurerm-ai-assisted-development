Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-009-EOF` as the final marker.

<a name="impl-wf-009"></a>

### IMPL-WF-009: Establish ownership before ordering operations
- Rule: Before proposing a new schema, identify what Terraform manages ([IMPL-WF-001A]). Explain the [resource boundary][schema-boundary] using the supported operations, permissions and lifecycle. Decide ownership before grouping or flattening fields ([IMPL-SCHEMA-015], [IMPL-SCHEMA-011]). Preserve shipped boundaries during maintenance unless explicitly changing them. If ownership is unclear, identify the missing fact and ask a maintainer before choosing.
  - Keep intrinsic settings, inseparable child configuration and references managed solely with the parent inline. Prefer a separate resource for an independently managed object. Check identity, API and control-plane or data-plane boundaries, not just the Azure path.
  - For a relationship, prefer an association when the link needs an independent lifecycle, permissions or administrative owner. For a dedicated binding endpoint or a required detach before endpoint destruction, establish what a separate Terraform address would let the user manage or order independently. Recommend an association when that benefit is demonstrated. An ID argument, nested block or separate API call alone is insufficient.
  - Explain who establishes and removes the link and how the endpoints survive independent detachment. These design preferences do not mandate a resource split.
- Rule: When a standalone association exclusively owns a relationship, the parent must not expose a configurable argument or block for that same relationship. Reading the property from Azure or preserving it in a parent request does not require a Terraform schema field. A justified computed-only output exposes the value without granting configuration ownership. Distinguish exclusive ownership from supported inline and standalone alternatives or a parent that establishes links for a coordinator to verify and detach.
- Rule: Leave creation and destruction of separately managed resources to Terraform's dependency graph. Trace both expression references and the HCL `depends_on` meta-argument. Prefer references where they express the dependency; use `depends_on` for verified hidden dependencies. Neither transfers ownership.
- Rule: Within one operation, [sequence the API calls][perf-dependencies] it owns so each prerequisite succeeds before dependent work starts ([IMPL-WF-007]). Do not assume calls are safe to parallelize just because their Terraform resources share no ordering edge.
- Rule: For [separately managed settings and associations][impl-associations], trace both resources' schemas, IDs, reads and writes. Establish ownership per operation down to the property or collection member. Neither an `_association` suffix nor a field exposed in parent state establishes who writes it. Association Create establishes the link unless the parent establishes it and Create verifies it instead ([IMPL-WF-002B]). When the managed target is a binding or membership, verify that target in Read ([IMPL-WF-002G]). A parent lookup alone does not prove membership. Do not infer that a coordination resource can reconstruct all configured links from its ID.
- Rule: Do not introduce competing writers. Each writer sharing a remote object must change only what it owns. Where inline and standalone management are both supported, preserve externally managed settings when the inline configuration is absent. Check explicit removal separately against the target schema and plan. An unrelated parent update must neither discard independently managed values nor reinstate detached ones. Check the actual serialized request and account for overlapping reads and writes under [IMPL-WF-008] and [IMPL-PATCH-002].
- Rule: On association Delete, clear only the owned reference, remove only the matching membership or delete the independently addressable binding, according to the verified API. Preserve both endpoints, other memberships and unrelated configuration. For a separately managed setting with a reset obligation, restore the verified default or inheritance, not an assumed schema default or previous value. Removing state alone does not perform a required detach or reset.
- Rule: For [typed Delete][impl-delete], identify all owned work before the first destructive call. For a coordinator, recover the managed links from persisted data and detach them in the required order. Use a state-only release only when the established lifecycle requires no remote change.
- Rule: Apply [Delete safeguards][impl-delete-protections] to the operation each controls. Trace effective provider defaults and overrides, service protections and request options. If primary deletion is prohibited, a necessary destructive prerequisite is forbidden or a required protection check cannot be resolved, return a contextual error with the ID intact before starting the affected work ([IMPL-WF-002G]). Do not remove children in preparation for a prohibited parent deletion.
- Rule: When only additional destruction is disabled, complete the permitted removal. Detach without destroying a retained object, or soft-delete without purging, as the verified lifecycle requires. Complete required and permitted cleanup under [IMPL-WF-007]. Do not infer permission from ownership alone or invent a feature flag or lookup for an unconditional operation.
- Rule: Establish the [required Delete inputs][impl-delete-inputs] under [IMPL-WF-001C] before destructive work. Trace saved fields through refresh and each supported import ([IMPL-WF-002H]). A successful decode does not prove completeness. Distinguish a verified empty collection from missing links. If required inputs cannot be recovered, return a contextual error with the ID intact ([IMPL-WF-002G]); do not guess ownership or silently skip cleanup.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource-vs-inline.md`][guide-new-resource-vs-inline] gives design heuristics and explicitly protects externally created properties under `Both inline and separate`. An [acceptance scenario][inline-ownership-test] distinguishes omission from an explicit empty collection.
  - Compare [a scoped binding][association-conflict] with [membership in a parent collection][association-membership]. A [documented detach prerequisite][association-order] can justify separate coordination even without a binding endpoint. The [coordinator's own lookup][association-lookup] does not enumerate the links.
  - The [association arguments][association-arguments] configure a membership absent from the [parent schema][association-schema]. A full parent write could erase that membership, so [parent Update][association-parent] preserves the current list while the association [adds][association-add] and [removes one member][association-remove]. In another design the [parent establishes links][association-establish], while the association [checks them][association-check] and [detaches them][association-detach].
  - Compare [clearing a reference][association-clear], [deleting a binding][association-delete] and [restoring inheritance][association-reset]. The operation follows the managed responsibility, not the Terraform type name.
  - Compare [conditional purge][delete-purge], [ordered cleanup of generated objects][delete-cleanup] and [intentional release without deletion][delete-release]. These establish different responsibilities, not a general requirement to purge, delete dependencies or leave remote objects untouched.
  - A [parent Delete][delete-prerequisite] stops when its [helper refuses child destruction][delete-refusal]. In contrast, a [detach-only setting][delete-detach] preserves the object after removing the link. A [purge option][delete-option] changes the [serialized request][delete-option-query], not whether Delete runs. Returning success on refusal would let the [Plugin SDK][delete-state] forget an object that still requires management.
  - Terraform [builds and walks the graph][terraform-graph] using references and [explicit dependencies][depends-on]. Compare a [provider-owned follow-up after Create][create-follow-up] with an [association that reads again after locking][association-lock].

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-011]: ./IMPL-SCHEMA-011.md#impl-schema-011
[IMPL-SCHEMA-015]: ./IMPL-SCHEMA-015.md#impl-schema-015
[IMPL-WF-001A]: ./IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001C]: ./IMPL-WF-001C.md#impl-wf-001c
[IMPL-WF-002B]: ./IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g
[IMPL-WF-002H]: ./IMPL-WF-002H.md#impl-wf-002h
[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007
[IMPL-WF-008]: ./IMPL-WF-008.md#impl-wf-008

<!-- Cross-Document Section Anchors -->

[impl-associations]: ../../companions/implementation/implementation-associations.md#impl-associations
[impl-delete]: ../../companions/implementation/implementation-delete.md#impl-delete
[impl-delete-inputs]: ../../companions/implementation/implementation-delete.md#impl-delete-inputs
[impl-delete-protections]: ../../companions/implementation/implementation-delete.md#impl-delete-protections
[perf-dependencies]: ../../companions/implementation/performance-optimization.md#perf-dependencies
[schema-boundary]: ../../companions/implementation/schema-blocks.md#schema-boundary

<!-- External Sources and Examples -->

[association-add]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_create.go#L77-L109
[association-arguments]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_schema.go#L12-L29
[association-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_read.go#L64-L81
[association-clear]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_delete.go#L92-L98
[association-conflict]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_data_collection_rule_association/r_create.go#L29-L42
[association-delete]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_data_collection_rule_association/r_delete.go#L20-L30
[association-detach]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_delete.go#L32-L48
[association-establish]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_route/r_create.go#L60-L79
[association-lock]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/subnet_network_security_group_association/r_create.go#L88
[association-lookup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_read.go#L19-L42
[association-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_read.go#L67-L84
[association-order]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/r/cdn_frontdoor_custom_domain_association.html.markdown#L119-L123
[association-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint/r_update.go#L33-L67
[association-remove]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint_application_security_group_association/r_delete.go#L69-L94
[association-reset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/loganalytics/resources/log_analytics_workspace_table/r_delete.go#L31-L46
[association-schema]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/private_endpoint/r_schema.go
[create-follow-up]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/storage/resources/storage_account/r_create.go#L215
[delete-cleanup]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/azurestackhci/resources/stack_hci_deployment_setting/r_delete.go#L46-L98
[delete-detach]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/virtual_machine_implicit_data_disk_from_source/r_delete.go#L67-L84
[delete-option]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/machinelearning/resources/ai_foundry/r_delete.go#L29-L37
[delete-option-query]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/machinelearningservices/2025-06-01/workspaces/method_delete.go#L43-L49
[delete-prerequisite]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_backup_vault/r_delete.go#L32-L43
[delete-purge]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/managedhsm/resources/key_vault_managed_hardware_security_module_key/r_delete.go#L47-L65
[delete-refusal]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/netapp/resources/netapp_backup_vault/r_read.go#L131-L160
[delete-release]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/authorization/resources/role_management_policy/r_delete.go#L15-L24
[delete-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L945-L966
[depends-on]: https://developer.hashicorp.com/terraform/language/meta-arguments/depends_on
[guide-new-resource-vs-inline]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource-vs-inline.md
[inline-ownership-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/network/resources/network_security_group/resource_test.go#L67
[terraform-graph]: https://developer.hashicorp.com/terraform/internals/graph

<!-- IMPL-WF-009-EOF -->
