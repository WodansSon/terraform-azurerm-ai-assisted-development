Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002B-EOF` as the final marker.

<a name="impl-wf-002b"></a>

### IMPL-WF-002B: Protect existing objects from unintended adoption during Create
- Rule: Before the first write in typed or untyped managed Create, [check whether the target already exists][impl-import-checks] unless the user has enabled overwrite. Check the same object or association the write would manage, in the same scope. Reuse a shared check that already does this and propagate its error. An importer or a lookup of the parent alone does not protect the target.
- Rule: With overwrite disabled, return `metadata.ResourceRequiresImport(r.ResourceType(), id)` for an existing target in typed Create, `tf.ImportAsExistsError` in untyped Create, or the equivalent provider conflict error for that target. Proceed only on confirmed absence, such as a target 404 or an absent association in a complete parent response. Return other lookup failures before writing.
- Rule: When `SkipImportCheckOnCreateAndAllowOverwritingExistingResources` is enabled, skip the import-only lookup and rejection. Keep reads needed to validate prerequisites or build the request, including their error handling. For a shared read, gate only the import rejection. Use the checkout's feature accessor.
- Rule: With overwrite disabled, omit the check only for a verified exception, such as a setting that always exists and is updated in place with no separate object to adopt. Preserve the specific reason. An association name, missing standalone GET or lint suppression alone does not establish an exception.
- Rule: Distinguish [validation-only Create][impl-associations] from writing a binding ([IMPL-WF-009]). When the parent establishes the link and Create only verifies it with no separate object to adopt, require the link even with overwrite enabled. Do not reject that prerequisite as a duplicate. If Create writes a binding or membership, check that target under the ordinary rules above.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] explains the overwrite guard before an upsert. [`reference-acceptance-testing.md`][reference-acceptance-testing] exercises duplicate creation, not an import round trip.
  - [AZR024][azr024] looks for an import error call, including in helpers. [AZR012][azr012] checks its guard. Compare a [delegated check][import-delegated], a [required parent read][import-parent] and an [always-present setting][import-setting].
  - Compare [checking for an existing binding][association-conflict] with [validating parent-created links][association-validate]. Rejecting the required links would prevent every valid Create in the latter design.
  - The provider's [untyped Resource Group Create][untyped-group-create] guards its lookup and `tf.ImportAsExistsError(...)` the same way.

<!-- Contract Rule References -->

[IMPL-WF-009]: ./IMPL-WF-009.md#impl-wf-009

<!-- Cross-Document Section Anchors -->

[impl-associations]: ../../companions/implementation/implementation-associations.md#impl-associations
[impl-import-checks]: ../../companions/implementation/implementation-create.md#impl-import-checks

<!-- External Sources and Examples -->

[association-conflict]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/monitor/resources/monitor_data_collection_rule_association/r_create.go#L29-L42
[association-validate]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cdn/resources/cdn_frontdoor_custom_domain_association/r_create.go#L16-L44
[azr012]: https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR012_import_check_ignores_overwrite_flag/README.md
[azr024]: https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR024_create_missing_existing_check/README.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[import-delegated]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/policy/helpers/assignment_resource_base.go#L68-L91
[import-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/communication_service_email_domain_association/r_create.go#L61-L113
[import-setting]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/cosmos/resources/cosmosdb_postgresql_coordinator_configuration/r_create.go#L18-L48
[reference-acceptance-testing]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-acceptance-testing.md
[untyped-group-create]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/resource/resources/resource_group/r_create.go#L33

<!-- IMPL-WF-002B-EOF -->
