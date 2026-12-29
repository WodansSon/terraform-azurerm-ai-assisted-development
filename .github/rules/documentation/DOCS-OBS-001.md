Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-OBS-001-EOF` as the final marker.

<a name="docs-obs-001"></a>

### DOCS-OBS-001: Prefer boolean `*_enabled` over string toggles (observation-only)
- Example: [Values][docs-behavior]
- **Rule**: When schema evidence shows an argument is a `TypeString` enum that is effectively a boolean toggle (for example allowed values `Enabled`/`Disabled`, `Enable`/`Disable`, or `On`/`Off`), prefer a boolean `*_enabled` field.
- **Tri-state nuance**: if a third value exists (for example `None`), a string enum may be justified.
- **Auditor behavior**: report as an **Observation** only (not an Issue), unless the docs are incorrect relative to the current schema.
- **Docs behavior**: documentation MUST describe the schema as it exists today. This observation must NOT be used to justify rewriting docs to a hypothetical boolean field; it should only surface as an observation about schema design.

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior

<!-- DOCS-OBS-001-EOF -->
