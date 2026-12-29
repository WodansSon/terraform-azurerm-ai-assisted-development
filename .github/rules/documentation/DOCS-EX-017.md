Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EX-017-EOF` as the final marker.

<a name="docs-ex-017"></a>

### DOCS-EX-017: Do not introduce net-new `depends_on` without evidence
- Example: [Dependencies][docs-dependencies]
- **Rule**: Check `depends_on` as a Terraform meta-argument, not a provider field. Trace expression references and explicit dependencies through creation and reverse destruction. Check that the targets are declared and the example introduces no cycle.
- **Rule**: Prefer a reference when it expresses the dependency. Add `depends_on` only for a verified hidden dependency or an example explicitly teaching that ordering. Do not infer ordering from block position or a shared parent. Preserve existing dependencies under [DOCS-EX-004].
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added to prevent speculative example fixes that add `depends_on` without proof
  - Works with [DOCS-EVID-001] to keep ordering guidance evidence-based

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-004]: ./DOCS-EX-004.md#docs-ex-004

<!-- Cross-Document Section Anchors -->

[docs-dependencies]: ../../companions/documentation/shared/dependencies.md#docs-dependencies

<!-- DOCS-EX-017-EOF -->
