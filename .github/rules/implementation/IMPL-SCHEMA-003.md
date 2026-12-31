Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-003-EOF` as the final marker.

<a name="impl-schema-003"></a>

### IMPL-SCHEMA-003: Generic fallback validators are last-resort, not the target state
- Rule: Validate strings against the accepted pattern, enum, length, ID, or format. Use `validation.StringIsNotEmpty` alone for non-empty free text when there is no more specific constraint.
- Rule: For numeric API arguments, establish the [unit and accepted values][schema-consistency] for the target operation under [IMPL-EVID-002]. Use `IntBetween` or `FloatBetween` for inclusive ranges and a set validator for discrete choices. Use `IntAtLeast` or `FloatAtLeast` alone only for a verified minimum with no upper bound. An unknown maximum is not evidence of an unbounded range.
- Rule: Check constraints in the units Terraform accepts, accounting for any conversion to and from the API. Do not infer bounds from a numeric SDK type or a similarly named field. Apply [IMPL-SCHEMA-019] before tightening existing validation.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] under `Validation` distinguishes fixed sets, bounded numbers, minimum-only numbers, and free text. Its examples contrast bounded storage size with minimum-only parallelism.
  - [`guide-new-fields-to-resource.md`][guide-new-fields-to-resource] describes minimum string validation. [`guide-breaking-changes.md`][guide-breaking-changes] lists more restrictive validation under `Breaking Schema Changes and Deprecations`.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-consistency]: ../../companions/implementation/schema-patterns.md#schema-consistency

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-new-fields-to-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-fields-to-resource.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md

<!-- IMPL-SCHEMA-003-EOF -->
