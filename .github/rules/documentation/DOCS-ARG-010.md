Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-ARG-010-EOF` as the final marker.

<a name="docs-arg-010"></a>

### DOCS-ARG-010: ID-segment ordering must be evidence-based
- Example: [Fields][docs-field-order]
- **Rule**: Trace the registered object's Create, Read, or importer to the ID path and the arguments supplying it. Distinguish a parent ID from an unrelated reference or filter. Skip fixed segments and provider-supplied values. Treat a composite parent ID as one argument; do not unpack it into invented inputs.
- **Rule**: Put the argument supplying the last user-specified segment first (often `name`), then the remaining distinct ID arguments in path order from the root toward the child. Use this order on new and existing pages. With no user-supplied ID segments, start at the next applicable group in [DOCS-ARG-002]. Do not promote fields by spelling alone.
- **Auditor behavior**: For an incorrect order, cite the implementation mapping and give the exact corrected sequence. If the mapping is unresolved, identify the evidence gap under [DOCS-EVID-001], not an ordering Issue.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`reference-documentation-standards.md`][reference-documentation-standards] specifies the last user-supplied segment first. Ordering the remaining arguments by ID path is the toolkit tie-break, not an additional upstream requirement.

<!-- Contract Rule References -->

[DOCS-ARG-002]: ./DOCS-ARG-002.md#docs-arg-002
[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001

<!-- Cross-Document Section Anchors -->

[docs-field-order]: ../../companions/documentation/fields.md#docs-field-order

<!-- External Sources and Examples -->

[reference-documentation-standards]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/reference-documentation-standards.md

<!-- DOCS-ARG-010-EOF -->
