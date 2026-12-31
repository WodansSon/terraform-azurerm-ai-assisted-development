Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-019-EOF` as the final marker.

<a name="impl-schema-019"></a>

### IMPL-SCHEMA-019: Preserve current behavior when preparing a next-major breaking change
- Rule: For a schema change intended for the next major release, define the target schema first and restore the currently supported definition under the provider revision's [major-release feature flag][schema-feature-flags]. Preserve the current CRUD behavior on that branch. Do not silently drop a supported field or change a default in advance of the transition.
- Rule: For a [renamed optional argument with both names available][api-boolean-rename], make both names `Optional` and `Computed` with reciprocal `ConflictsWith` in current-major mode. Deprecate only the old name. In next-major mode keep only the replacement with its target definition. Use one compatibility block, not inline functions that switch individual schema settings.
- Rule: In typed and untyped implementations, honor either configured name on Create and on supported updates. Distinguish an explicit zero value from omission and from a value carried over in state. Map the same remote setting back to the supported names on Read and import. Gate legacy access, not replacement support. Assess stored-state changes separately under [IMPL-SCHEMA-018].
- Rule: For [resource or data source removal][migration-removal], deprecate the type in the current major and gate its registration for the removal release. Verify that the registered implementation actually exposes the warning. If the checkout has no verified mechanism for that surface and replacement status, identify the limitation under [IMPL-EVID-002]; do not invent a successor.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] distinguishes schema transitions, changes to defaults, and resource removal. Under `Breaking Schema Changes and Deprecations`, the schema comments require both computed flags and both conflicts. The Create example starts with the replacement and checks whether the legacy input was configured.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ./IMPL-EVID-002.md#impl-evid-002
[IMPL-SCHEMA-018]: ./IMPL-SCHEMA-018.md#impl-schema-018

<!-- Cross-Document Section Anchors -->

[api-boolean-rename]: ../../companions/implementation/api-evolution-patterns.md#api-boolean-rename
[migration-removal]: ../../companions/implementation/migration-guide.md#migration-removal
[schema-feature-flags]: ../../companions/implementation/schema-transitions.md#schema-feature-flags

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md

<!-- IMPL-SCHEMA-019-EOF -->
