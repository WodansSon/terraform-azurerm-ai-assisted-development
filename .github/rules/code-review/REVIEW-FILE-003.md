Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-FILE-003-EOF` as the final marker.

<a name="review-file-003"></a>

### REVIEW-FILE-003: Self-review recursion prevention is explicit
- Rule: If the invoked review entry-point skill file itself is part of the reviewed change-set, skip only that specific file.
- Rule: The skip must be disclosed explicitly in the review output.

<!-- REVIEW-FILE-003-EOF -->
