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

Read this entire index. Consider every entry for the current phase, including required work not visible in the diff. If unsure, read the rule to decide. Recheck selection as evidence changes. Follow applicable dependencies, not every navigation link. A grouped file is one read; apply each rule under its own conditions.

Read each applicable rule file to EOF and verify its final marker (the filename without `.md` plus `-EOF` in an HTML comment) before use. Reuse verified reads within this run. Recover truncated sections or use the calling workflow's preflight stop if verification fails, including for later selections.

Select applicability, status and reporting on every normal review. For eligible Go lines select snapshot and pinned build checks before any probe. Only a missing driver or confirmed plugin mismatch selects [REVIEW-LINT-002F] before launch. Select both invocation rules before lint and attribution for completed results. Never infer a clean result from an unavailable check.

<a name="review-lint-rules"></a>

## Review lint rules

- [REVIEW-LINT-001] - Include a report on every normal review
- [REVIEW-LINT-002] - Determine applicability from the selected diff
- [REVIEW-LINT-002A] - Use the provider's pinned build
- [REVIEW-LINT-002B] - Run once and block until completion
- [REVIEW-LINT-002C] - Use structured output and concrete package arguments
- [REVIEW-LINT-002E] - Match both the scope and the snapshot
- [REVIEW-LINT-002F] - Offer one trusted build for a missing driver or confirmed plugin mismatch
- [REVIEW-LINT-003] - Classify results, failures and skipped runs
- [REVIEW-LINT-004] - Attribute findings to reviewed changes only
- [REVIEW-LINT-005] - Populate the presentation payload

<!-- Contract Rule References -->

[REVIEW-LINT-001]: ../rules/review-linter/REVIEW-LINT-REPORT.md#review-lint-001
[REVIEW-LINT-002]: ../rules/review-linter/REVIEW-LINT-002.md#review-lint-002
[REVIEW-LINT-002A]: ../rules/review-linter/REVIEW-LINT-002A.md#review-lint-002a
[REVIEW-LINT-002B]: ../rules/review-linter/REVIEW-LINT-INVOCATION.md#review-lint-002b
[REVIEW-LINT-002C]: ../rules/review-linter/REVIEW-LINT-INVOCATION.md#review-lint-002c
[REVIEW-LINT-002E]: ../rules/review-linter/REVIEW-LINT-002E.md#review-lint-002e
[REVIEW-LINT-002F]: ../rules/review-linter/REVIEW-LINT-002F.md#review-lint-002f
[REVIEW-LINT-003]: ../rules/review-linter/REVIEW-LINT-003.md#review-lint-003
[REVIEW-LINT-004]: ../rules/review-linter/REVIEW-LINT-004.md#review-lint-004
[REVIEW-LINT-005]: ../rules/review-linter/REVIEW-LINT-REPORT.md#review-lint-005

<!-- Internal Section Anchors -->

[review-lint-rules]: #review-lint-rules

<!-- REVIEW-LINT-CONTRACT-EOF -->
