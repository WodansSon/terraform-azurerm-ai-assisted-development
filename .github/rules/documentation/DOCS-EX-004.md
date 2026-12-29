Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-004-EOF` as the final marker.

<a name="docs-ex-004"></a>

### DOCS-EX-004: Preserve required `depends_on` verbatim when rewriting examples
- Example: [Dependencies][docs-dependencies]
- **Rule**: Preserve existing `depends_on` lists verbatim and include the exact dependencies required by prose or notes. Add missing declarations to the page; never remove or shorten the list to simplify or repair an example.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Removing dependencies during a rewrite can silently change operation order.

<!-- Cross-Document Section Anchors -->

[docs-dependencies]: ../../companions/documentation/shared/dependencies.md#docs-dependencies

<!-- DOCS-EX-004-EOF -->
