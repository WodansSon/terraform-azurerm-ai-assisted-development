Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule file to EOF and verify `DOCS-IMP-EOF` as the final marker.

<a name="docs-imp-001"></a>

### DOCS-IMP-001: Import example correctness
- Example: [Import][docs-import]
- **Scope**: resources only.
- **Rule**: Trace the registered managed resource's CLI string through the effective importer, including wrappers, identity selection and custom validation or transformations. Check the parser's segments, separators and casing against Create and Read. For passthrough, follow the string into Read. Document the accepted input, not a transformed state ID.
- **Rule**: Inspect the available implementation even when drafting a missing section. Structured identity fields and stored IDs alone do not prove the CLI input. If it remains unverified, identify the missing evidence under [DOCS-EVID-001] rather than guessing.

<a name="docs-imp-002"></a>

### DOCS-IMP-002: Import section must include standard wording and example
- Example: [Import][docs-import]
- **Scope**: resources only.
- **Rule**: Import section MUST include a resource-specific sentence of the form:
  - `A <Resource Name> can be imported using the `resource id`, e.g.`
  - Use `An` instead of `A` when `<Resource Name>` starts with a vowel.
  - `<Resource Name>` should match the resource name used in the page’s summary sentence (see [DOCS-WORD-003]) and should be singular.
- **Rule**: Import section MUST include a `shell` fenced block containing a `terraform import <resource_address> <resource_id>` example.

<a name="docs-imp-003"></a>

### DOCS-IMP-003: Import example determinism (stubs and placeholders)
- Example: [Import][docs-import]
- **Scope**: resources only.
- **Rule**: Use the `.example` instance and `00000000-0000-0000-0000-000000000000` for the subscription ID. Derive each name placeholder from its preceding ARM path key: remove a trailing `s` if present, preserve casing and append `1`. Use `resourceGroups/resourceGroup1`.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-WORD-003]: ./DOCS-WORD-003.md#docs-word-003

<!-- Cross-Document Section Anchors -->

[docs-import]: ../../companions/documentation/import.md#docs-import

<!-- DOCS-IMP-EOF -->
