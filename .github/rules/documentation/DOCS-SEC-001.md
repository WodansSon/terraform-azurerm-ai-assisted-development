Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-SEC-001-EOF` as the final marker.

<a name="docs-sec-001"></a>

### DOCS-SEC-001: Distinguish sensitive and write-only values
- Example: [Write-only inputs][docs-secrets]
- **Rule**: `Sensitive` redacts normal Terraform display. It does not by itself encrypt data or exclude it from plans or state. Do not describe ordinary sensitive inputs or computed results as write-only.
- **Rule**: For a write-only resource argument, include `Write-Only` inside the required/optional parentheses. Its value is not persisted in resource state. Do not extend that guarantee to its ordinary version argument or other copies. Write-only arguments require Terraform 1.11 or later.
- **Rule**: Document the actual update trigger and how to change it. Apply [DOCS-ARG-005] to its allowed values and [DOCS-NOTE-002] to pairing and conflicts. Check examples under [DOCS-EX-005] and [DOCS-EX-010] without reproducing secrets.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] shows the label, version requirement, trigger, and update behavior. Distinguishing display from storage in documentation claims is a local safeguard.

<!-- Contract Rule References -->

[DOCS-ARG-005]: ./DOCS-ARG-005.md#docs-arg-005
[DOCS-EX-005]: ./DOCS-EX-005.md#docs-ex-005
[DOCS-EX-010]: ./DOCS-EX-010.md#docs-ex-010
[DOCS-NOTE-002]: ./DOCS-NOTE-002.md#docs-note-002

<!-- Cross-Document Section Anchors -->

[docs-secrets]: ../../companions/documentation/secrets.md#docs-secrets

<!-- External Sources and Examples -->

[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md

<!-- DOCS-SEC-001-EOF -->
