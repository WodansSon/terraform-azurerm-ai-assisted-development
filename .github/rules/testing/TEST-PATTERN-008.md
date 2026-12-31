Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-008-EOF` as the final marker.

<a name="test-pattern-008"></a>

### TEST-PATTERN-008: Acctest helper struct names must stay canonical across all test variants
- Rule: Reuse one [canonical helper][tests-helpers] per Terraform resource or data source across all acceptance variants, including List and generated identity tests. Preserve an established helper. For a new surface prefer `ToCamel(x)Resource` or `ToCamel(x)DataSource` from the Terraform slug.
- Rule: For a new resource with identity, run narrow generation under [TEST-PATTERN-019] before finalizing the name. Match the emitted casing exactly, not product branding. In review compare the directive, generated output and handwritten uses in the selected snapshot without generating.
- Rule: Resolve drift at the source so regeneration uses the same type directly and produces no further diff. Align handwritten uses with the generator unless intentionally changing the shared generator. Never hand-edit generated tests or bridge a mismatch with variant types, aliases, adapters or wrappers.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [identity template][generated-checks] constructs the helper by name. A casing mismatch can break compilation or Generation Check (hashicorp/terraform-provider-azurerm#32194). Older helper suffixes vary; a suffix alone is not a mismatch.

<!-- Contract Rule References -->

[TEST-PATTERN-019]: ./TEST-PATTERN-019.md#test-pattern-019

<!-- Cross-Document Section Anchors -->

[tests-helpers]: ../../companions/testing/testing-fixtures.md#tests-helpers

<!-- External Sources and Examples -->

[generated-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/templates/identity_test.gotpl

<!-- TEST-PATTERN-008-EOF -->
