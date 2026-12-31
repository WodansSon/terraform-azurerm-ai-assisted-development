Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-010-EOF` as the final marker.

<a name="impl-schema-010"></a>

### IMPL-SCHEMA-010: Optional `TypeList` blocks with no required nested fields need explicit non-empty validation
- Rule: Check each configurable `pluginsdk.TypeList` block independently. If it has no required child, require at least one configured child when the block is present. Keep an optional block omissible. A required field in its parent, a sibling block, a default, or a list length check does not satisfy this requirement.
- Rule: Use `AtLeastOneOf` on the participating optional fields when they may coexist, or `ExactlyOneOf` for a verified exclusive choice. Validate presence, not truthiness. Use [singleton paths][schema-capabilities] only where supported. For repeated elements, enforce the constraint per element rather than checking only index zero.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `Validation for TypeList fields with no Required fields`
  - The example places the same `AtLeastOneOf` paths on both children. The [SDK path check][sdk-path-check] limits traversal to singleton lists.

<!-- Cross-Document Section Anchors -->

[schema-capabilities]: ../../companions/implementation/schema-patterns.md#schema-capabilities

<!-- External Sources and Examples -->

[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md
[sdk-path-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/schema.go#L1210

<!-- IMPL-SCHEMA-010-EOF -->
