Part of the [owning contract](../../contracts/review-linter.md). Read this rule to EOF and verify `REVIEW-LINT-002E-EOF` as the final marker.

<a name="review-lint-002e"></a>

### REVIEW-LINT-002E: Match both the scope and the snapshot

- Local review: use the unstaged diff, or staged fallback, plus reviewed untracked files selected by [REVIEW-FILE-003A]. Do not substitute a branch or merge-base diff.
- Committed review: consume the PR hunks or branch diff already selected under [REVIEW-FILE-004]; the linter does not reconstruct either scope. A missing local PR base is not a reason to skip lint when the PR line map and snapshot are verified. PR context conflicts still hard-stop upstream. Branch-wide linting does not need a PR number.
- The driver reads the working tree, not the index, a Git object, or a remote PR. For committed review verify that `HEAD` represents the reviewed revision and the lint inputs (including build/config files, Go sources, and untracked Go files) are not locally changed from that revision. Installed toolkit Markdown alone does not invalidate the snapshot. For staged review verify the working inputs match the reviewed index plus the included untracked files. If the snapshot or line mapping cannot be established, report `Not run`; do not stash, checkout, or lint a different snapshot.

<!-- Contract Rule References -->

[REVIEW-FILE-003A]: ../code-review/REVIEW-FILE-003A.md#review-file-003a
[REVIEW-FILE-004]: ../code-review/REVIEW-FILE-004.md#review-file-004

<!-- REVIEW-LINT-002E-EOF -->
