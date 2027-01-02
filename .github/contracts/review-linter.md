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
- The reviewed revision's `GNUmakefile` (`azproviderlint` target), custom build configuration and `.golangci.yml` own the driver, plugin pin, enabled checks and exclusions. The plugin is [katbyte/azproviderlint](https://github.com/katbyte/azproviderlint).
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

- For eligible Go lines, resolve the reviewed Git root (`git rev-parse --show-toplevel`) and verify the [selected snapshot][REVIEW-LINT-002E]. Before probing WSL or looking for a binary, read the `azproviderlint` target in that revision's `GNUmakefile`. Follow the driver used by its `run` command through variable definitions, build prerequisites and the custom build's working directory to the actual configuration file. Read these as data; do not run Make, evaluate shell expressions or choose paths by version, search order or existing binaries.
- Cross-check the driver's path against the configuration's `name` and `destination` relative to the build directory (the build directory itself when `destination` is omitted). Read the `github.com/katbyte/azproviderlint` module pin from that configuration and verify the plugin registration in `.golangci.yml`. Require one consistent configuration and driver path inside the checkout. Use Git-root-relative paths as literal arguments throughout, never as shell code.
- Only for a revision verified to predate integration, report `Not run`: `This revision predates AzureRM's azproviderlint integration. No setup action is needed.` For missing, ambiguous or contradictory evidence, report `Not run` with the specific reason. In either case, skip the probe and driver without suggesting a build. A missing familiar path does not establish the revision's age.
- When starting from Windows, verify WSL can run a command **in the reviewed checkout** before checking for the driver. From PowerShell at the reviewed root, pass the resolved configuration path as `$configPath` to `wsl.exe --cd "$PWD" --exec ls -d -- "$configPath"`. Require exit 0 and that relative path on stdout; finding `wsl.exe` alone is not sufficient. If already in WSL, use the current shell directly. On native Linux or macOS, use the native Go development shell without probing WSL.
- If the launcher is missing, the distribution cannot start, or the probe cannot access the checkout, report `Not run` with the observed reason and continue the review without lint coverage. Do not invoke the driver, prescribe a driver build, or install WSL. This is a lint prerequisite, not a review or installer prerequisite.
- If the environment is usable but the resolved driver is absent, inaccessible or not executable, report `Not run` with the path and the observed reason. Do not treat an access failure as a missing build.
- Otherwise, from the reviewed root in the checkout's Go development environment, run `go version -m` on the resolved driver. Verify its `github.com/katbyte/azproviderlint` dependency against the discovered pin; report the **plugin** version, not the golangci-lint driver version. For an incompatible, unverifiable or stale binary, report `Not run` and the actual failure or mismatch, not the missing-build message.
- A skipped check is neither a pass nor a blocking finding. Continue the review without lint coverage and supply [recovery guidance][REVIEW-LINT-005]. Do not install tools, build, fetch source, switch checkouts or borrow another binary.

For example, a build in `scripts` using `scripts/.custom-gcl.yml` with `name: golangci-with-modules` and no destination produces `scripts/golangci-with-modules`. If the target instead builds in `.tools` using `.tools/.custom-gcl.yml` with `destination: ./bin`, verify `.tools/bin/golangci-with-modules`, even if the old binary remains. If the target still invokes the old path but builds the new one, report the conflict, not a missing build.

<a name="review-lint-002b"></a>

### REVIEW-LINT-002B: Run once and block until completion

- Launch one synchronous lint run. If the terminal returns control early, wait for that same process. Do not classify partial output, narrate the wait, resume the audit, terminate the process, or start a second pass.

<a name="review-lint-002c"></a>

### REVIEW-LINT-002C: Use structured output and concrete package arguments

- From the reviewed root with its `.golangci.yml`, use the exact driver verified under [REVIEW-LINT-002A]. Replace `{{DRIVER_PATH}}` with its root-relative path and the example package with **separate, quoted arguments**, one literal `./`-prefixed package directory per distinct parent of an eligible Go file, in lexical order. Do not interpolate raw diff text into shell code.

```sh
"./{{DRIVER_PATH}}" run --enable-only azproviderlint --output.json.path=stdout --show-stats=false --issues-exit-code=1 "./internal/services/{{SERVICE_NAME}}"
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

For every `Not run`, explain in `Summary` what prevented lint coverage, what the contributor can do locally before rerunning the review, and that the review continued without lint coverage. Give advice only; never perform recovery or retry during the review. Keep setup advice out of `mustFix` and `ISSUES`. If the cause is uncertain, name the next check rather than guessing a fix.

| Observed failure | Local guidance |
| --- | --- |
| Revision verified to predate integration | Use the no-setup explanation in [REVIEW-LINT-002A]. No retry is needed. |
| Missing or conflicting configuration | Identify the missing input or conflicting paths. Ask the contributor to check the target and custom configuration in the reviewed revision. |
| Windows launcher, distribution or checkout probe failed | Make a working WSL distribution available if it cannot start. For an access failure, check that WSL can read the resolved configuration from this checkout and repeat the probe. |
| Driver absent or plugin pin mismatch | Name the missing driver or show expected and installed `azproviderlint` versions. Give the verified build target for this revision, not a guessed command. |
| Driver inaccessible, incompatible or metadata unavailable | Identify the failed check. Check access, platform compatibility or `go version -m` in the checkout's Go shell, as applicable. |
| Snapshot or line map unverified | Name the mismatched inputs or missing hunks. Use a checkout matching the reviewed commit, ensure staged inputs match the index plus reviewed untracked files, or obtain the complete selected diff, as applicable. |
| Package, configuration or type-check failure | Identify the affected package or file and the relevant diagnostic. Correct the reported problem before rerunning. |
| Timeout, invalid output or other execution failure | Describe the observed failure and identify what to inspect, such as the affected package, driver diagnostics or incomplete JSON output. |

Recommend a build only for a missing driver or confirmed plugin mismatch in a usable environment. Use the provider root in WSL on Windows (from PowerShell, `wsl --cd "$PWD"`) or the native Go shell on Linux or macOS. If the build target cannot be verified, direct the contributor to check the revision's build instructions instead.

Example for a verified target: `Expected azproviderlint v0.20.0, but the local driver contains v0.19.0. From the provider root in WSL, run make golangci-with-modules, then rerun the review. The review continued without lint coverage.`

<!-- Contract Rule References -->

[REVIEW-FILE-003A]: ./code-review.md#review-file-003a
[REVIEW-FILE-004]: ./code-review.md#review-file-004
[REVIEW-LINT-002A]: ./review-linter.md#review-lint-002a
[REVIEW-LINT-002E]: ./review-linter.md#review-lint-002e
[REVIEW-LINT-005]: ./review-linter.md#review-lint-005

<!-- Internal Section Anchors -->

[review-lint-rules]: #review-lint-rules

<!-- REVIEW-LINT-CONTRACT-EOF -->
