Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-004-EOF` as the final marker.

<a name="impl-schema-004"></a>

### IMPL-SCHEMA-004: Prefer SDK PossibleValues helpers for enum validation unless the real accepted subset is narrower
- Rule: Compare the SDK's `PossibleValuesFor...` result with the [configurable choices][schema-enums] for this field and API version, not all values Azure can return. Apply [IMPL-SCHEMA-008] to defaults and preserve supported inputs under [IMPL-SCHEMA-019]. Prefer the helper in `validation.StringInSlice(...)` only when the sets match.
- Rule: For a narrower supported set, list the supported SDK constants explicitly. If support depends on another input, keep all valid choices available and validate the combination under [IMPL-SCHEMA-001] rather than restricting every configuration to the smallest subset.
- Rule: Do not mix enum values from unrelated services or discriminator types into a field's validation list simply because they appear in the same SDK or provider tree.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` and `The None value or similar` shows why a configurable subset can exclude an API default.
  - Upstream contributor guidance in [`guide-new-fields-to-resource.md`][guide-new-fields-to-resource] says appropriate validation should be added for new properties and stronger patterns should be used when they can be determined

<!-- Contract Rule References -->

[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-008]: ./IMPL-SCHEMA-008.md#impl-schema-008
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-enums]: ../../companions/implementation/schema-validation.md#schema-enums

<!-- External Sources and Examples -->

[guide-new-fields-to-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md

<!-- IMPL-SCHEMA-004-EOF -->
