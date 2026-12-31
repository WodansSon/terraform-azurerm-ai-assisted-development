Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-TEST-001-EOF` as the final marker.

<a name="impl-test-001"></a>

### IMPL-TEST-001: Update tests when implementation behavior changes
- Example: [Write-only transitions][tests-write-only]
- Rule: Check existing coverage before adding tests for material changes to schema behavior, resource behavior or API mapping. Apply [TEST-WF-006] and [TEST-PATTERN-005] in the [testing contract](../../contracts/testing.md) before selecting unit or acceptance coverage. Cover the changed provider behavior, not the SDK itself.
- For write-only inputs, select the applicable transitions under [TEST-PATTERN-017].
- For state upgrades and next-major renames or removals, apply [TEST-PATTERN-013] and [TEST-PATTERN-014] from the [testing contract](../../contracts/testing.md) as applicable.

<!-- Contract Rule References -->

[TEST-PATTERN-005]: ../testing/TEST-PATTERN-005.md#test-pattern-005
[TEST-PATTERN-013]: ../testing/TEST-PATTERN-013.md#test-pattern-013
[TEST-PATTERN-014]: ../testing/TEST-PATTERN-014.md#test-pattern-014
[TEST-PATTERN-017]: ../testing/TEST-PATTERN-017.md#test-pattern-017
[TEST-WF-006]: ../testing/TEST-WF-006.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[tests-write-only]: ../../companions/testing/testing-write-only.md#tests-write-only

<!-- IMPL-TEST-001-EOF -->
