Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-CODE-001-EOF` as the final marker.

<a name="impl-code-001"></a>

### IMPL-CODE-001: Avoid unnecessary comments
- Example: [Required and redundant comments][clarity-comments]
- Rule: Prefer self-documenting code.
- Rule: Preserve required explanations, including the unit-test rationale under [TEST-WF-006] and the PATCH justification under [IMPL-PATCH-002]. For discretionary comments, limit them to non-obvious Azure quirks, SDK workarounds or limitations, irreducibly complex business logic or non-obvious state management.
- Rule: Do not add comments for variable assignments, struct initialization, standard Terraform or Go patterns, self-explanatory function calls, obvious field mappings, or routine error-handling and nil-check flow.
- Rule: For discretionary comments, prefer improving naming, extraction or structure first and comment only on the context that remains unclear.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[TEST-WF-006]: ../../contracts/testing.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[clarity-comments]: ../../companions/implementation/code-clarity-enforcement.md#clarity-comments

<!-- IMPL-CODE-001-EOF -->
