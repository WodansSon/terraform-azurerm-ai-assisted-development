Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-WORD-002-EOF` as the final marker.

<a name="docs-word-002"></a>

### DOCS-WORD-002: Enum wording
- Example: [Values][docs-behavior]
- **Rule**: Use `Possible values are ...`.
- **Single-value case**: use `The only possible value is ...`.
- **Range case**: use `Possible values range between `x` and `y`.` when the validation defines a numeric range.
- **Rule**: Replace legacy wording (`Valid options are`, `Valid values are`, `Possible values include`) with the canonical phrasing.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`reference-documentation-standards.md`][reference-documentation-standards] under `Arguments` -> `Descriptions`
  - That guidance defines the canonical wording for enums, single-value constraints, and numeric ranges

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-WORD-002-EOF -->
