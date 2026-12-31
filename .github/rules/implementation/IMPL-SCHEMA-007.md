Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-007-EOF` as the final marker.

<a name="impl-schema-007"></a>

### IMPL-SCHEMA-007: Preview fields should not be surfaced until they are GA
- Rule: For each newly exposed Azure field, including a computed-only attribute or a newly configurable output, verify [eligibility for that use][schema-preview] independently of API version selection ([IMPL-WF-006]). Wait for General Availability (GA) unless explicit, verifiable approval covers that field on that Terraform surface in the proposed role.
- Rule: If status is unknown and no applicable approval is established, identify the missing evidence and defer that addition. Do not infer maturity or approval from a name, SDK membership, a stable API, a preview API exception or a passing version check. Preserve unchanged shipped fields; they do not authorize new exposure.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Preview Fields` recommends waiting for GA because fields can change or disappear. The field-specific exception is toolkit policy, not a published HashiCorp approval procedure.
  - The [version linter][schema-preview-linter] checks dependencies, not field maturity. A [stable SDK consumer][schema-preview-subset] excludes a private-preview value. Neither establishes approval for a new field.

<!-- Contract Rule References -->

[IMPL-WF-006]: ./IMPL-WF-006.md#impl-wf-006

<!-- Cross-Document Section Anchors -->

[schema-preview]: ../../companions/implementation/schema-patterns.md#schema-preview

<!-- External Sources and Examples -->

[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[schema-preview-linter]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tools/preview-api-version-linter/main.go
[schema-preview-subset]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/apimanagement/resources/api_management_standalone_gateway/r_schema.go#L42-L47

<!-- IMPL-SCHEMA-007-EOF -->
