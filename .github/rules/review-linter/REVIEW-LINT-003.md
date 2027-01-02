Part of the [owning contract](../../contracts/review-linter.md). Read this rule to EOF and verify `REVIEW-LINT-003-EOF` as the final marker.

<a name="review-lint-003"></a>

### REVIEW-LINT-003: Classify completed results

| Evidence | Status |
| --- | --- |
| No eligible Go lines in the selected diff | `Not applicable` |
| Valid completed JSON and at least one reportable finding | `Issues found` |
| Valid completed JSON and zero reportable findings (including only out-of-diff findings) | `No issues` |
| Missing prerequisites, scope mismatch, load/type-check error, timeout, malformed/incomplete output, or other execution failure | `Not run` |

- Require a complete JSON object with an `Issues` array and `Report` object. With the specified exit-code flag, expect exit 0 for an empty array or exit 1 for a non-empty array **before diff filtering**. Exit 1 alone is not proof of a finding; exit 0 alone is not proof of a clean run.
- A non-empty `Report.Error`, a diagnostic from `typecheck`, a package/analysis failure in stderr or `Report.Warnings`, or a missing/invalid finding position prevents a clean classification. Do not discard execution errors as out-of-diff diagnostics. Fail closed as `Not run` with a reason; do not salvage partial findings or retry in text mode.

<!-- REVIEW-LINT-003-EOF -->
