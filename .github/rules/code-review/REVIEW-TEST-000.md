Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-TEST-000-EOF` as the final marker.

<a name="review-test-000"></a>

### REVIEW-TEST-000: Code review is not a test-execution workflow
- Rule: Normal code review is audit-only and does not execute unit tests, acceptance tests, `go test`, `runTests`, `TF_ACC` runs, or other test commands unless the user explicitly asks for test execution as part of the review.
- Rule: Review may inspect changed test files, test structure, test naming, and embedded Terraform, but should not run tests merely to improve confidence, reduce residual risk language, or validate a suspected issue during ordinary review flow.
- Rule: If a reviewer believes running tests would help, that belongs in a follow-up suggestion or a separate user-approved validation step, not the default review procedure.

<!-- REVIEW-TEST-000-EOF -->
