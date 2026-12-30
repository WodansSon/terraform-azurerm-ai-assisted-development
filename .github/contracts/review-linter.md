# Review Linter Compliance Contract

## Consumers

- Consumer: `.github/skills/aztf-code-review-local-changes/SKILL.md`
  - Role: Auditor
  - Requires EOF Load: yes
- Consumer: `.github/skills/aztf-code-review-committed-changes/SKILL.md`
  - Role: Auditor
  - Requires EOF Load: yes

## Canonical sources of truth (precedence)

- `.github/contracts/code-review.md` and the active entry-point skill own review scope and hard stops.
- The reviewed provider checkout's `GNUmakefile` (`azproviderlint` target), `.tools/.custom-gcl.yml`, and `.golangci.yml` own the driver, plugin pin, enabled checks, and exclusions. The plugin is [katbyte/azproviderlint](https://github.com/katbyte/azproviderlint).
- This contract owns review-time execution, diff filtering, status, and actionable findings. The presentation contract and schema own the rendered layout.

Conflict resolution:

- Use the **Azure provider plugin only** from the provider's CI driver, not the entire CI lint suite. A one-rule standalone command does not apply the provider's plugin configuration and is not a substitute.
- A package analysis is not the review scope: only diagnostics on the selected diff enter the review.

## Rule IDs

[REVIEW-LINT-*][review-lint-rules] identifies rules shared by both entry points.

## Evidence hierarchy

- The current review diff and file contents determine reportable paths and lines.
- The completed driver exit status, stdout JSON, and separate stderr diagnostics determine the result. The driver does not infer a review scope, fetch a PR, or report changed-line counts.

<a name="review-lint-rules"></a>

## Review lint rules

<a name="review-lint-001"></a>

### REVIEW-LINT-001: Include a report on every normal review

- Populate `linterReport` and `mustFix` even when the linter is not applicable or cannot run. A linter result does not replace the rest of the audit.

<a name="review-lint-002"></a>

### REVIEW-LINT-002: Determine applicability from the selected diff

- Consider `internal/**/*.go`, including tests. Collect added lines on the **new** side of the selected hunks, not context or removed lines. All lines in a new or reviewed untracked Go file qualify. For renames, use the destination path and only changed lines.
- If no eligible lines exist (for example docs-only, deletion-only, or pure rename), use `Not applicable` without invoking the driver. Missing or truncated diff evidence is not proof of an empty diff.

<a name="review-lint-002a"></a>

### REVIEW-LINT-002A: Use the provider's pinned build

- Check the reviewed revision's build target and plugin configuration **before** checking for a binary. If the revision predates the integration, report `Not run`: `This revision predates AzureRM's azproviderlint integration. No setup action is needed.` Do not suggest a build or borrow tools from another checkout. If the evidence is incomplete, report what is missing instead of assuming the revision's age.
- Only for eligible Go lines on a supported revision, when starting from Windows, verify WSL can run a command **in the reviewed checkout** before checking for the driver. From PowerShell at the reviewed Git root, run `wsl.exe --cd "$PWD" --exec ls -d .tools/.custom-gcl.yml`. Require exit 0 and the named relative path on stdout; finding `wsl.exe` alone is not sufficient. If already in WSL, use the current shell directly. On native Linux or macOS, use the native Go development shell without probing WSL.
- If the launcher is missing, the distribution cannot start, or the probe cannot access the checkout, report `Not run` with the observed reason and continue the review without lint coverage. Do not invoke the driver, prescribe a driver build, or install WSL. This is a lint prerequisite, not a review or installer prerequisite.
- If the environment is usable but `.tools/bin/golangci-with-modules` is absent, report `Not run` with this summary: The local linter has not been built. On Windows, open PowerShell at the root of this AzureRM provider checkout and run `wsl --cd "$PWD"` to start WSL in that directory. If already in WSL, `cd` to the checkout using its WSL path instead. On Linux or macOS, open your Go development shell at the checkout root. From that shell (WSL on Windows), run `make golangci-with-modules`, then rerun the review. The current review will continue without lint coverage.
- Otherwise run from the reviewed Git root (`git rev-parse --show-toplevel`) in the checkout's Go development environment with its `.golangci.yml`. Verify the `github.com/katbyte/azproviderlint` dependency in `go version -m .tools/bin/golangci-with-modules` against `.tools/.custom-gcl.yml`; report the **plugin** version, not the golangci-lint driver version. For an incompatible or stale binary, report `Not run` and the actual mismatch, not the missing-build message.
- A skipped check is neither a pass nor a blocking finding. Continue the review without lint coverage. Do not install tools, build, fetch source, or switch checkouts during a read-only review.

<a name="review-lint-002b"></a>

### REVIEW-LINT-002B: Run once and block until completion

- Launch one synchronous lint run. If the terminal returns control early, wait for that same process. Do not classify partial output, narrate the wait, resume the audit, terminate the process, or start a second pass.

<a name="review-lint-002c"></a>

### REVIEW-LINT-002C: Use structured output and concrete package arguments

- Use the following command shape. Replace the placeholder with **separate, quoted arguments**, one literal `./`-prefixed package directory per distinct parent of an eligible Go file, in lexical order. Do not interpolate raw diff text into shell code.

```sh
.tools/bin/golangci-with-modules run --enable-only azproviderlint --output.json.path=stdout --show-stats=false --issues-exit-code=1 ./internal/services/{{SERVICE_NAME}}
```

- Do not pass individual files, a recursive `./...`, a PR number, a standalone rule selector, or `--fix`. Keep stderr available for failure diagnosis but separate from JSON; do not merge it into stdout or scrape human-readable statistics.

<a name="review-lint-002e"></a>

### REVIEW-LINT-002E: Match both the scope and the snapshot

- Local review: use the unstaged diff, or staged fallback, plus reviewed untracked files selected by [REVIEW-FILE-003A]. Do not substitute a branch or merge-base diff.
- Committed review: consume the PR hunks or branch diff already selected under [REVIEW-FILE-004]; the linter does not reconstruct either scope. A missing local PR base is not a reason to skip lint when the PR line map and snapshot are verified. PR context conflicts still hard-stop upstream. Branch-wide linting does not need a PR number.
- The driver reads the working tree, not the index, a Git object, or a remote PR. For committed review verify that `HEAD` represents the reviewed revision and the lint inputs (including build/config files, Go sources, and untracked Go files) are not locally changed from that revision. Installed toolkit Markdown alone does not invalidate the snapshot. For staged review verify the working inputs match the reviewed index plus the included untracked files. If the snapshot or line mapping cannot be established, report `Not run`; do not stash, checkout, or lint a different snapshot.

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

<a name="review-lint-004"></a>

### REVIEW-LINT-004: Attribute findings to reviewed changes only

- For each `Issues[]` item from `FromLinter: "azproviderlint"`, normalize `Pos.Filename` to a repo-relative path and match `Pos.Line` (or its explicit `LineRange.From` through `LineRange.To`) against the selected new-side lines for that path. Do not match by basename alone. Do not turn another tool's diagnostic into an Azure rule.
- Surface **every matching finding** both as a blocking review Issue and as one actionable `mustFix` entry. Do not surface unchanged lines or siblings just because their package was analyzed. Account for excluded diagnostics in the summary, not in `ISSUES` or `MUST FIX`.

<a name="review-lint-005"></a>

### REVIEW-LINT-005: Populate the presentation payload

- `Version`: the verified plugin version, or `n/a` if not established. `Status`: exactly one of the four values above. `Run Scope`: the actual packages and the local, PR, or branch diff used for filtering; identify skips explicitly.
- `Issue Count`: the number of matching findings as a string, `0` for a completed run with none, or `n/a` for a failed/skipped run. `Summary`: state the scoped result or failure reason. Never describe a zero count as a clean package, full CI pass, or clean branch.
- Use the rule ID in `Text` when present, preserving the diagnostic wording without duplicating its prefix. Render `CHECKID [basename:line](repo/relative/path#Lline): message`; disambiguate duplicate basenames using the repo-relative path as label. If no rule ID is supplied, use `azproviderlint` rather than guessing one.
- With no reportable findings, `mustFix` contains exactly `- None`. Do not manufacture metadata from a prior run or persist linter logs during normal review.

<!-- Contract Rule References -->

[REVIEW-FILE-003A]: ./code-review.md#review-file-003a
[REVIEW-FILE-004]: ./code-review.md#review-file-004

<!-- Internal Section Anchors -->

[review-lint-rules]: #review-lint-rules

<!-- REVIEW-LINT-CONTRACT-EOF -->
