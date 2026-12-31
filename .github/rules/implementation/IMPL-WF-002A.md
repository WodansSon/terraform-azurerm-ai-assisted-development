Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002A-EOF` as the final marker.

<a name="impl-wf-002a"></a>

### IMPL-WF-002A: Existing resources retrofitting list support should add the full companion set together
- Example: [Adding a query to an existing parent][impl-decisions]
- Rule: When adding list support to an existing resource, plan Resource Identity, the list implementation in the parent's layout ([IMPL-WF-001B]), service registration, list-query acceptance coverage, and list-resource docs as one workflow.
- Rule: Do not treat list registration, list tests, or list-resource docs as optional follow-up work when the change is explicitly adding list support to an existing resource.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Upstream contributor guidance in [`guide-list-resource.md`][guide-list-resource] describes the full list-resource workflow: identity prerequisite, implementation, tests, and docs
  - Upstream provider PR `hashicorp/terraform-provider-azurerm#32192` (`List and identity implementation - azurerm_web_pubsub_custom_certificate`) is a concrete example of retrofitting an existing resource with Resource Identity, list implementation, list tests, and list-resource docs together

<!-- Contract Rule References -->

[IMPL-WF-001B]: ./IMPL-WF-001B.md#impl-wf-001b

<!-- Cross-Document Section Anchors -->

[impl-decisions]: ../../companions/implementation/implementation-guide.md#impl-decisions

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md

<!-- IMPL-WF-002A-EOF -->
