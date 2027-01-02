Part of the [owning contract](../../contracts/review-linter.md). Read this rule file to EOF and verify `REVIEW-LINT-REPORT-EOF` as the final marker.

<a name="review-lint-001"></a>

### REVIEW-LINT-001: Include a report on every normal review

- Populate `linterReport` and `mustFix` even when the linter is not applicable or cannot run. A linter result does not replace the rest of the audit.

<a name="review-lint-005"></a>

### REVIEW-LINT-005: Populate the presentation payload

- `Version`: the verified plugin version, or `n/a` if not established. `Status`: exactly one of the four values in [REVIEW-LINT-003]. `Run Scope`: the actual packages and the local, PR, or branch diff used for filtering; identify skips explicitly.
- `Issue Count`: the number of matching findings as a string, `0` for a completed run with none, or `n/a` for a failed/skipped run. `Summary`: state the scoped result or failure reason. Never describe a zero count as a clean package, full CI pass, or clean branch.
- Use the rule ID in `Text` when present, preserving the diagnostic wording without duplicating its prefix. Render `CHECKID [basename:line](repo/relative/path#Lline): message`; disambiguate duplicate basenames using the repo-relative path as label. If no rule ID is supplied, use `azproviderlint` rather than guessing one.
- With no reportable findings, `mustFix` contains exactly `- None`. Do not manufacture metadata from a prior run or persist linter logs during normal review.

For every `Not run`, explain in `Summary` what prevented lint coverage, what the contributor can do locally before rerunning the review, and that the review continued without lint coverage. Do not retry. Keep setup advice out of `mustFix` and `ISSUES`. If the cause is uncertain, name the next check rather than guessing a fix. After successful setup, report the actual lint result, not the initial driver problem.

| Observed failure | Local guidance |
| --- | --- |
| Revision verified to predate integration | Use the no-setup explanation in [REVIEW-LINT-002A]. No retry is needed. |
| Missing or conflicting configuration | Identify the missing input or conflicting paths. Ask the contributor to check the target and custom configuration in the reviewed revision. |
| Windows launcher, distribution or checkout probe failed | Make a working WSL distribution available if it cannot start. For an access failure, check that WSL can read the resolved configuration from this checkout and repeat the probe. |
| User explicitly declined setup | Set `Run Scope` to `Skipped` followed by the selected local, PR or branch scope. In `Summary`, state that the user declined to build or rebuild the driver required for that scope. Give the required plugin pin and the missing path or installed version. Explain how to approve setup on a later review. |
| Approval unavailable or not received | Explain why approval could not be obtained and how to approve setup in an interactive review. Never attribute a decline to the user without an explicit refusal. |
| Trust or destination check failed | Identify the unverified input or path. Advise checking it against a trusted provider revision, not executing the reviewed build. |
| Approved setup failed | State the failed step and relevant diagnostic. Identify what to correct before rerunning. Do not claim lint ran. |
| Driver inaccessible, incompatible or metadata unavailable | Identify the failed check. Check access, platform compatibility or `go version -m` in the checkout's Go shell, as applicable. |
| Snapshot or line map unverified | Name the mismatched inputs or missing hunks. Use a checkout matching the reviewed commit, ensure staged inputs match the index plus reviewed untracked files, or obtain the complete selected diff, as applicable. |
| Package, configuration or type-check failure | Identify the affected package or file and the relevant diagnostic. Correct the reported problem before rerunning. |
| Timeout, invalid output or other execution failure | Describe the observed failure and identify what to inspect, such as the affected package, driver diagnostics or incomplete JSON output. |

Example for a missing driver: `Run Scope` is `Skipped - current branch`. `Summary` is `The user declined to build the azproviderlint v0.20.0 driver required for this branch. The driver is missing at .tools/bin/golangci-with-modules. The review continued without lint coverage. Approve setup on the next review to enable lint.`

<!-- Contract Rule References -->

[REVIEW-LINT-002A]: ./REVIEW-LINT-002A.md#review-lint-002a
[REVIEW-LINT-003]: ./REVIEW-LINT-003.md#review-lint-003

<!-- REVIEW-LINT-REPORT-EOF -->
