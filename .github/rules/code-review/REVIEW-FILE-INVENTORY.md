Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-FILE-INVENTORY-EOF` as the final marker.

<a name="review-file-001"></a>

### REVIEW-FILE-001: Review the full change-set in scope
- Rule: Every changed file reported by the selected diff scope must be considered.
- Rule: Apply [IMPL-CODE-003] to each file in the selected snapshot, independently of Go scope or a visible header change. This check alone does not expand implementation or lint scope.
- Rule: Do not silently skip files.

<a name="review-file-002"></a>

### REVIEW-FILE-002: Classify changed files accurately
- Rule: Added, modified, deleted, staged, and untracked files must be counted and described accurately.
- Rule: Do not misclassify deleted files as modified files, or untracked files as tracked additions.

<!-- Contract Rule References -->

[IMPL-CODE-003]: ../implementation/IMPL-CODE-003.md#impl-code-003

<!-- REVIEW-FILE-INVENTORY-EOF -->
