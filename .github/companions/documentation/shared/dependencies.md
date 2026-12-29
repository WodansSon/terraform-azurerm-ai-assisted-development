# Working Terraform examples

This companion illustrates the [documentation shared contract](../../../instructions/documentation-shared-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-DEPENDENCIES-EOF` as the final marker. Stop if either check fails.

<a name="docs-dependencies"></a>

## Dependencies and adjacent notes

A reference to a Resource Group's name already orders creation after the group and destruction before it. That relationship does not need a separate `depends_on`.

Suppose a separate grant must exist before the consumer is created, but the consumer reads no grant value. With the grant declared on the page, `depends_on = [azurerm_example_grant.example]` inside the consumer expresses that hidden dependency. Terraform destroys the consumer before the grant. If the declaration is missing, restore it rather than shortening the list. Preserve the accompanying explanation of the ordering, correcting it if the example changes ([DOCS-EX-004], [DOCS-EX-017], [DOCS-EX-018]).

## Repairing a copied example

For [DOCS-EX-005], replace a literal credential with an input such as `var.client_secret` without a secret default. The name reflects the input, not a value copied from a live configuration.

For [DOCS-EX-009] and [DOCS-EX-012], repair a missing closing brace in the Terraform block. Keep the runnable example rather than replacing the section with a sentence about running it. A CLI transcript does not replace the configuration.

For a paired version argument, see the [write-only example][docs-secrets].

<!-- Contract Rule References -->

[DOCS-EX-004]: ../../../rules/documentation/DOCS-EX-004.md#docs-ex-004
[DOCS-EX-005]: ../../../rules/documentation/DOCS-EX-005.md#docs-ex-005
[DOCS-EX-009]: ../../../rules/documentation/DOCS-EX-009.md#docs-ex-009
[DOCS-EX-012]: ../../../rules/documentation/DOCS-EX-012.md#docs-ex-012
[DOCS-EX-017]: ../../../rules/documentation/DOCS-EX-017.md#docs-ex-017
[DOCS-EX-018]: ../../../rules/documentation/DOCS-EX-018.md#docs-ex-018

<!-- Cross-Document Section Anchors -->

[docs-secrets]: ../secrets.md#docs-secrets

<!-- DOCUMENTATION-DEPENDENCIES-EOF -->
