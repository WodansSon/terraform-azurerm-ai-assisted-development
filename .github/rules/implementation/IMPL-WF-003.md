Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-003-EOF` as the final marker.

<a name="impl-wf-003"></a>

### IMPL-WF-003: New resources must include the required documentation companions
- Example: [List applicability and deliverables][impl-list-support]
- Rule: For new resources, plan and implement the primary resource documentation and the corresponding list-resource documentation when a list resource is required.
- Rule: Place list-resource docs under `website/docs/list-resources/` and treat them as part of the default new-resource workflow, not as an optional follow-up.
- Rule: If a new resource is using the maintainer-reviewed exception path that omits the list resource, explicitly document that exception in the PR rather than silently skipping the list-resource docs.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] Step 10 says new resources must add documentation for the resource
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] Step 7 says list resources require manual documentation under `website/docs/list-resources/`
  - The same upstream workflow now makes list resources mandatory for all new resources unless a maintainer applies the documented exception path

<!-- Cross-Document Section Anchors -->

[impl-list-support]: ../../companions/implementation/implementation-guide.md#impl-list-support

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md

<!-- IMPL-WF-003-EOF -->
