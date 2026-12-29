Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-004-EOF` as the final marker.

<a name="docs-arg-004"></a>

### DOCS-ARG-004: Defaults must be documented
- Example: [Values][docs-behavior]
- **Rule**: Use `Defaults to ...` for the effective schema default, including `false` and `0`. Qualify conditional defaults. A child default does not enable an omitted block. Do not present an API-only default, a Read result, or prior state as a schema default.
- **Rule**: Check removal separately from initial omission. For a reset, retention, or clearing claim, trace the plan with prior state when only that input is removed, then any resulting update and Read. `Optional` + `Computed` alone proves none of these outcomes. Do not substitute an explicit empty collection or an unrelated update for removal.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] under `Descriptions` specifies default wording. [`best-practices.md`][best-practices] under `Setting Properties to Optional + Computed` distinguishes API defaults and explicit clearing. The isolated removal check is a local safeguard.

<!-- Cross-Document Section Anchors -->

[docs-behavior]: ../../companions/documentation/behavior.md#docs-behavior

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-ARG-004-EOF -->
