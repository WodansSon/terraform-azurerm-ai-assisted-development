Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-005-EOF` as the final marker.

<a name="docs-ex-005"></a>

### DOCS-EX-005: Examples must not hard-code secrets
- Example: [Dependencies][docs-dependencies]
- **Rule**: Examples must not contain passwords/tokens/keys/client secrets/private keys/SAS tokens.
- **Fix**: replace literals with `var.<name>` or similar non-secret placeholders.

<!-- Cross-Document Section Anchors -->

[docs-dependencies]: ../../companions/documentation/shared/dependencies.md#docs-dependencies

<!-- DOCS-EX-005-EOF -->
