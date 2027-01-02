Part of the [owning contract](../../contracts/review-linter.md). Read this rule to EOF and verify `REVIEW-LINT-002-EOF` as the final marker.

<a name="review-lint-002"></a>

### REVIEW-LINT-002: Determine applicability from the selected diff

- Consider `internal/**/*.go`, including tests. Collect added lines on the **new** side of the selected hunks, not context or removed lines. All lines in a new or reviewed untracked Go file qualify. For renames, use the destination path and only changed lines.
- If no eligible lines exist (for example docs-only, deletion-only, or pure rename), use `Not applicable` without invoking the driver. Missing or truncated diff evidence is not proof of an empty diff.

<!-- REVIEW-LINT-002-EOF -->
