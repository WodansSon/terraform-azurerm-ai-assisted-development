# Import evidence

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-IMPORT-EOF` as the final marker. Stop if either check fails.

<a name="docs-import"></a>

## Follow the registered importer

To apply [DOCS-IMP-001] in the [docs contract](../../instructions/documentation-compliance-contract.instructions.md), trace the **string passed on the command line** in the target checkout:

- **Untyped resource:** Follow the registered `Importer:` helper or state callback to the parser, validator, or ID type it uses. If it validates Resource Identity, follow the branch for a non-empty ID string, not the branch for structured identity fields.
- **Typed resource (`internal/sdk`):** Follow the resource wrapper rather than looking for an `Importer:` field on the resource. The default importer calls `IDValidationFunc()`. When the wrapper selects the `ResourceWithIdentity` importer instead, the CLI parser uses the ID type returned by `Identity()`. On either path, follow `CustomImporter()` if implemented: it can further restrict the input or transform it before Read.
- **Check the example:** Use the effective parser's segments, separators, and canonical casing. Cross-check against Read and the ID formatter used in Create. If import passes the string through unchanged without validating its shape, follow it into Read. If import transforms the string, document the **input**, not the resulting state ID. When the evidence does not establish a format, report what is missing rather than inventing one.

For example, suppose a custom importer accepts `/tenant/T/widgets/oak` but stores `/widgets/oak`. The short form in state is not evidence that the CLI accepts it. If all that is available is the state value, the accepted syntax remains unverified.

For the complete section and shell fence see the [resource template][docs-resource-template] ([DOCS-IMP-002], [DOCS-IMP-003]). A parser segment `customDomains/{name}` becomes `customDomains/customDomain1`; preserve the key's casing.

<!-- Contract Rule References -->

[DOCS-IMP-001]: ../../rules/documentation/DOCS-IMP.md#docs-imp-001
[DOCS-IMP-002]: ../../rules/documentation/DOCS-IMP.md#docs-imp-002
[DOCS-IMP-003]: ../../rules/documentation/DOCS-IMP.md#docs-imp-003

<!-- Cross-Document Section Anchors -->

[docs-resource-template]: resource.md#docs-resource-template

<!-- DOCUMENTATION-IMPORT-EOF -->
