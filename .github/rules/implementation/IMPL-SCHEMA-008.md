Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-008-EOF` as the final marker.

<a name="impl-schema-008"></a>

### IMPL-SCHEMA-008: Represent Azure `None`-style defaults as omission/null in schema design
- Rule: For a new configurable argument, including `Optional` with `Computed`, check whether an API value such as `None`, `Off`, or `Default` has the same effect as omitting the argument. If so, use Terraform omission/null instead of accepting or defaulting to that literal in the schema. Translate omission to the representation the operation needs and map the returned default back to no selection. For a computed-only attribute, report the value returned by Azure, including `None`.
- Rule: Establish equivalence for the specific field under [IMPL-EVID-002] and [IMPL-SCHEMA-001]. Preserve distinct choices such as disabling rather than inheriting, and existing supported inputs under [IMPL-SCHEMA-019]. A [child default][schema-none-conversion] does not establish that its entire block is absent. A SKU supporting a feature does not establish its default.
- Rule: Verify how Create expresses omission and how Read represents the result, including on import. Check removal separately under [IMPL-PATCH-001] and [IMPL-PATCH-002]; neither a nil pointer nor a normalized state value proves that the previous setting was cleared.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `The None value or similar`
  - The `shutdown_on_idle` example converts one configurable default. The following note explicitly preserves computed-only values. The `SKU fields` section explains that SKU implementations vary.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-PATCH-001]: ./IMPL-PATCH-001.md#impl-patch-001
[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-001]: ./IMPL-SCHEMA-001.md#impl-schema-001
[IMPL-SCHEMA-019]: ./IMPL-SCHEMA-019.md#impl-schema-019

<!-- Cross-Document Section Anchors -->

[schema-none-conversion]: ../../companions/implementation/schema-patterns.md#schema-none-conversion

<!-- External Sources and Examples -->

[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md

<!-- IMPL-SCHEMA-008-EOF -->
