Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-006B-EOF` as the final marker.

<a name="impl-schema-006b"></a>

### IMPL-SCHEMA-006B: Preserve the managed target throughout its lifecycle
- Rule: For typed and untyped managed resources, establish the target from Create ([IMPL-SCHEMA-006A]) or the accepted import. Parse the persisted ID under [IMPL-SCHEMA-006] for Read, refresh, Update and Delete. Preserve the same logical object in requests, state and applicable Resource Identity. Propagate parse failures without substituting another target or clearing the ID.
- Rule: Derive [parent IDs][impl-read-scope] from every inherited segment of the persisted ID. Preserve a virtual resource's identifying parent, the exact child or membership key and each composite component's role and order. A miss against a different target cannot establish absence ([IMPL-WF-002G]).
- Rule: Never replace an established segment with provider configuration. Reject a mismatch when a verified restriction requires it. Keep independent links in their own scope. Use provider context to resolve missing information only where the ID format and operation require it, for example to locate a management client for a data-plane URL. Do not infer cross-subscription support or restrictions.
- Rule: For SDK updates, client replacements and refactors, compare the same inputs before and after. Trace affected callers through helpers, client initialization and each revision's request builder to the actual path and final state writes. Distinguish provider, persisted and linked scopes where they can differ. Preserve intended behavior, not a prior defect. For an explicit correction or supported identity transition, verify the resulting target and subsequent operations against that change.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-resource-ids.md`][guide-resource-ids] describes parsing state after Create and ordered composite IDs. Compare a [parent derived from the child][read-parent] with a [relationship using both components][read-membership].
  - Compare how the [old request builder][read-client-path] and the [replacement builder][read-id-path] select the subscription for the same operation. The former reads the client field; the latter uses the supplied ID.

<!-- Contract Rule References -->

[IMPL-SCHEMA-006]: ./IMPL-SCHEMA-006.md#impl-schema-006
[IMPL-SCHEMA-006A]: ./IMPL-SCHEMA-006A.md#impl-schema-006a
[IMPL-WF-002G]: ./IMPL-WF-002G.md#impl-wf-002g

<!-- Cross-Document Section Anchors -->

[impl-read-scope]: ../../companions/implementation/implementation-guide.md#impl-read-scope

<!-- External Sources and Examples -->

[guide-resource-ids]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md
[read-client-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/6ddb8872cc49523f3d1735c3baed2c7136473670/vendor/github.com/Azure/azure-sdk-for-go/services/appinsights/mgmt/2020-02-02/insights/apikeys.go#L258-L267
[read-id-path]: https://github.com/hashicorp/terraform-provider-azurerm/blob/933ca1ad3f96e067f76825a0a83024abed41145e/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/applicationinsights/2015-05-01/componentapikeysapis/method_apikeysget.go#L21-L29
[read-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/communication/resources/communication_service_email_domain_association/r_read.go#L54-L104
[read-parent]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/appservice/resources/linux_web_app_slot/r_read.go#L96-L128

<!-- IMPL-SCHEMA-006B-EOF -->
