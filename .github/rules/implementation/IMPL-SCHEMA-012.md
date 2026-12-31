Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-012-EOF` as the final marker.

<a name="impl-schema-012"></a>

### IMPL-SCHEMA-012: Require portal-required inputs unless the API works without them
- Rule: For a new [portal-required input][schema-portal], use `Required` when the Azure Portal marks it required for the same operation and configuration. If the requirement applies only to a particular choice, enforce it only there ([IMPL-SCHEMA-013]). Do not transfer a Create requirement to a computed lookup result.
- Rule: Allow `Optional` only with evidence that the API accepts a request without the property and the resource still performs its intended function. Trace the serialized request. An SDK pointer, `omitempty`, a provider-supplied value or a successful response alone does not establish both facts. Apply [IMPL-SCHEMA-001] to verified defaults.
- Rule: If applicability is unresolved, identify the missing evidence ([IMPL-EVID-002]). Preserve shipped optional inputs during maintenance and migration. Making them required is a breaking change ([IMPL-SCHEMA-019]).
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Required fields in Azure Portal vs API documentation` gives the two-part exception. A [provider schema][schema-portal-required] requires a positive allocation because omission yields zero despite the [optional SDK property][schema-portal-model].
  - [`guide-breaking-changes.md`][guide-breaking-changes] lists making properties required as a breaking schema change.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-013]: ./IMPL-SCHEMA-013.md#impl-schema-013
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-portal]: ../../companions/implementation/schema-validation.md#schema-portal

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[schema-portal-model]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/go-azure-sdk/resource-manager/devopsinfrastructure/2025-09-20/pools/model_organization.go#L6-L12
[schema-portal-required]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/manageddevopspools/resources/managed_devops_pool/r_schema.go#L67-L75

<!-- IMPL-SCHEMA-012-EOF -->
