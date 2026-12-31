Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002G-EOF` as the final marker.

<a name="impl-wf-002g"></a>

### IMPL-WF-002G: Handle absence in managed operations and select typed data source results
- Rule: During managed Read, remove a resource from Terraform state only when the tracked target is confirmed to no longer exist. If an unexpected error prevents that determination, return the error and preserve the resource ID.
- Rule: In typed managed Read, identify the tracked object, setting or relationship ([IMPL-WF-009]). Verify each [lookup and its result][impl-read-absence] against the persisted target under [IMPL-SCHEMA-006B]. Apply the following decisions to the verified operation, not to the HTTP status or request order alone:

  | Result | Action |
  | --- | --- |
  | The managed target is present | Continue mapping state and applicable identity ([IMPL-WF-002C]). |
  | The target is absent, including a verified service-specific deletion signal | Return `metadata.MarkAsGone(id)` immediately for the managed ID. Do not flatten, write identity or encode state after removal. |
  | A required parent or endpoint is missing and the managed relationship cannot exist without it | Mark the relationship gone, not the related object. |
  | A membership search has not found the managed child or link | Mark it gone only after a successful, complete search of the correct scope ([IMPL-WF-010]). |
  | The target is absent at one location but another valid location remains | Check the alternative. Remove only when all applicable locations confirm absence. |
  | An optional component is absent by design | Represent only that component as absent and continue Read. |
  | A required supplementary lookup fails, even with a 404 | Return the error without clearing the managed ID. |
  | A request fails unexpectedly or required data is incomplete | Return a contextual error. A nil model, partial result, cancellation or timeout alone never proves deletion. |

- Rule: In [typed managed Update][impl-update-absence], if the target or an indispensable parent is missing, return a contextual error and preserve the managed ID. Do not use `MarkAsGone`, clear the ID another way or return success without the required mutation. The Read decisions above apply to lifecycle Read, not to lookups inside Update ([IMPL-WF-002F]).
- Rule: Follow verified alternative lookups before concluding absence. If only an optional component is absent, apply its supported behavior and continue any remaining planned work ([IMPL-PATCH-002]). Propagate unexpected lookup failures without clearing the ID. Neither a 404 alone nor a different resource's behavior establishes which case applies.
- Rule: For [typed managed Delete][impl-delete], parse the persisted ID ([IMPL-SCHEMA-006B]) and establish the removal responsibilities under [IMPL-WF-009]. For an ordinary object use synchronous `Delete` or asynchronous `DeleteThenPoll` under [IMPL-WF-007]. Perform a preliminary lookup only when required, for example to check protection, preserve siblings or obtain cleanup inputs. Do not require a GET or an explicit 404 branch on every Delete.
- Rule: A verified absence satisfies only the corresponding removal. An indispensable parent's absence can establish that a membership cannot exist. A complete search can establish that the exact link is already gone. Skip only the satisfied work and finish any other required detachments, resets, purge or cleanup. Do not infer completion from a status code, missing model or failed lookup.
- Rule: Return a contextual error with the ID intact on unexpected lookup errors, missing required data or failed operations and waits ([IMPL-ERR-001]). Return `nil` only when all applicable responsibilities are satisfied. The typed wrapper does not invoke Read after Delete. Leave ID clearing to the Plugin SDK in new code. Preserve existing `MarkAsGone` on confirmed absence when no work remains.
- Rule: Preserve verified service-specific checks and readiness handling ([IMPL-WF-007]). Do not invent probes for a state-only lifecycle or infer a deletion signal from a sibling. If the lookup semantics are unclear, ask before implementing the affected branch ([IMPL-EVID-002]).
- Rule: In a [typed data source Read][impl-data-source-lookup], return a contextual not-found error when the requested object or an indispensable parent is confirmed absent. Check established alternatives before concluding absence. For a required match, search the correct scope to completion before reporting no match ([IMPL-WF-010]). Never substitute managed removal (`MarkAsGone`), an empty ID or a successful result with invented values for a failed lookup.
- Rule: Establish [how the lookup selects results][impl-data-source-selection] after applying all supported filters. If exactly one object is required, return a contextual ambiguity error for multiple distinct matches. A verified unique key within the requested scope permits selecting its match directly. Do not choose the first or last object by incidental response order or invent a tie-breaker.
- Rule: When the lookup defines a ranking, apply that ordering and any established tie-breaker to the eligible matches. For a collection, preserve all applicable matches within the supported limits. Before accepting a result, process every page that can affect it and propagate required page failures ([IMPL-WF-010]). If the intended selection is unclear, resolve it before implementing ([IMPL-EVID-002]).
- Rule: Propagate unexpected request or search failures and report missing required response data as errors ([IMPL-ERR-001]), not as absence. Continue after a verified optional component is absent, mapping only that component as absent. Return an empty collection for a successful search with no results when the lookup permits it; return an error when it requires a match. Determine this from the supported behavior, not the type name or HTTP status alone.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] requires marking a missing resource gone during Read and returning genuine errors. The [typed helper][read-gone] clears the ID and returns nil, which signals absence to the [Plugin SDK][plugin-sdk-read] during refresh. The decision table applies that standard to different lookup purposes.
  - [`guide-new-data-source.md`][guide-new-data-source] requires an error for a missing object. The [data source wrapper][lookup-wrapper] calls Read directly. Compare [required and optional GETs][lookup-optional] with a [required selection][lookup-match], a [collection allowing zero results][lookup-empty] and a [filter requiring results][lookup-filter].
  - The [typed name search][lookup-ambiguity] rejects multiple matches despite the [page describing a first match][lookup-ambiguity-docs]. Compare an [untyped lookup with explicit ordering][lookup-ranked] and its [documented sort direction][lookup-ranked-docs]. A later page can disprove uniqueness or supply a better match. Neither example establishes a universal selection policy.
  - The [Update wrapper][read-after-update] treats nil as success and calls Read with the same resource data. Clearing the ID in Update can therefore pass an empty ID to Read. Preserving it and reporting the failed operation is a toolkit safeguard. Compare an [Update that propagates the GET error][update-delta] with its [Read][update-absence-read] and an [Update requiring its parent][update-parent].
  - A missing [optional component][update-optional] can make its removal unnecessary. An [alternative lookup][update-alternative] can diagnose failover without authorizing a write to the other location.
  - [`guide-new-resource.md`][guide-new-resource] demonstrates `DeleteThenPoll` followed by success. The [typed Delete wrapper][delete-wrapper] returns the callback result directly. The [Plugin SDK][delete-state] clears the ID after success, including before replacement. Swallowing a failure can therefore remove a still-managed object from state.
  - Compare a [direct synchronous Delete][delete-sync], a [verified missing target][delete-absent], an [existing `MarkAsGone` branch][delete-gone] and a [reset requiring the parent model][delete-parent]. A failed lookup cannot establish the same facts as confirmed absence.
  - Compare the [target and optional configuration][read-optional] with a [required related lookup][read-supplementary]. A [relationship][read-membership] can disappear even when both endpoints exist. A [failover lookup][read-alternative] can succeed after the first miss.
  - A [registration][read-registration] tracks effective status, not just an API record. An [ID-only Read][read-state-only] reconstructs state without a remote lookup.

<!-- Contract Rule References -->

[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-006B]: ./IMPL-SCHEMA-006B.md#impl-schema-006b
[IMPL-WF-002C]: ./IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002F]: ./IMPL-WF-002F.md#impl-wf-002f
[IMPL-WF-007]: ./IMPL-WF-007.md#impl-wf-007
[IMPL-WF-009]: ./IMPL-WF-009.md#impl-wf-009
[IMPL-WF-010]: ./IMPL-WF-010.md#impl-wf-010

<!-- Cross-Document Section Anchors -->

[impl-data-source-lookup]: ../../companions/implementation/implementation-lookup-results.md#impl-data-source-lookup
[impl-data-source-selection]: ../../companions/implementation/implementation-lookup-results.md#impl-data-source-selection
[impl-delete]: ../../companions/implementation/implementation-delete.md#impl-delete
[impl-read-absence]: ../../companions/implementation/implementation-read.md#impl-read-absence
[impl-update-absence]: ../../companions/implementation/implementation-update-results.md#impl-update-absence

<!-- External Sources and Examples -->

[delete-absent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/eventhub/resources/eventhub_consumer_group/r_delete.go#L20-L32
[delete-gone]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_failover_group/r_delete.go#L28-L39
[delete-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssql/resources/mssql_job_schedule/r_delete.go#L32-L55
[delete-state]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L945-L966
[delete-sync]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_delete.go#L17-L34
[delete-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L74-L77
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[lookup-ambiguity]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/dns/resources/dns_zone/data_source.go#L153-L180
[lookup-ambiguity-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/d/dns_zone.html.markdown#L31-L33
[lookup-empty]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/managed_disks/data_source.go#L265-L318
[lookup-filter]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/systemcentervirtualmachinemanager/resources/system_center_virtual_machine_manager_inventory_items/data_source.go#L109-L130
[lookup-match]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/subscription/resources/location/data_source.go#L109-L141
[lookup-optional]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/automation/resources/automation_runbook/data_source.go#L131-L166
[lookup-ranked]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/compute/resources/image/data_source.go#L175-L206
[lookup-ranked-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/d/image.html.markdown#L31
[lookup-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_data_source.go#L51-L59
[plugin-sdk-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L302-L310
[read-after-update]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L121-L133
[read-alternative]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/postgres/resources/postgresql_flexible_server_virtual_endpoint/r_read.go#L35-L59
[read-gone]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/resource.go#L220
[read-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/communication_service_email_domain_association/r_read.go#L54-L104
[read-optional]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/static_web_app/r_read.go#L34-L117
[read-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/resource/resources/resource_provider_feature_registration/r_read.go#L38-L45
[read-state-only]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/containers/resources/container_registry_task_schedule_run_now/r_read.go#L15-L27
[read-supplementary]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/authorization/resources/marketplace_role_assignment/r_read.go#L79-L85
[update-absence-read]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_read.go#L25-L37
[update-alternative]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/postgres/resources/postgresql_flexible_server_virtual_endpoint/r_update.go#L38-L51
[update-delta]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_workspace/r_update.go#L17-L61
[update-optional]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/mssqlmanagedinstance/resources/mssql_managed_instance/r_update.go#L146-L181
[update-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/servicebus/resources/servicebus_namespace_customer_managed_key/r_update.go#L30-L48

<!-- IMPL-WF-002G-EOF -->
