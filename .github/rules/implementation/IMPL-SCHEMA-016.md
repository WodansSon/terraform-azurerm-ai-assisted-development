Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-016-EOF` as the final marker.

<a name="impl-schema-016"></a>

### IMPL-SCHEMA-016: Avoid ambiguous collection-shaped schemas and name configured blocks by their real cardinality
- Rule: When an Azure API models repeated items as a list but multiple entries could target the same semantic slot, redesign the Terraform schema to eliminate ambiguity instead of letting configuration order imply which entry wins.
- Rule: Use singular names for blocks that represent one configured object at a time, even when the underlying schema uses `TypeList` or another repeated container.
- Rule: Use plural names for lists of primitive values and for computed-only collections that return multiple values rather than a single configured object.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`schema-design-considerations.md`][schema-design-considerations] under `Eliminate ambiguity in collection-typed arguments`
  - That guidance says ambiguous collection-based shapes should be redesigned so the Terraform schema does not permit multiple conflicting values for the same conceptual slot
  - [`reference-naming.md`][reference-naming] recommends these [collection names][schema-collection-names] under `Singular and Plural Block Property Naming Conventions`. The toolkit requires this convention for new public keys so the name reflects how users configure or read the value. Apply [IMPL-SCHEMA-014] to shipped keys.

<!-- Contract Rule References -->

[IMPL-SCHEMA-014]: ./IMPL-SCHEMA-014.md#impl-schema-014

<!-- Cross-Document Section Anchors -->

[schema-collection-names]: ../../companions/implementation/schema-patterns.md#schema-collection-names

<!-- External Sources and Examples -->

[reference-naming]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-naming.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md

<!-- IMPL-SCHEMA-016-EOF -->
