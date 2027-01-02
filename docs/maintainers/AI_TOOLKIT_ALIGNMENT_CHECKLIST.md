# AI Toolkit Alignment Checklist

This checklist is for maintainers of this repository.

Use it when you want to answer questions like:

- Is the AI toolkit up to date?
- Did we wire a new contract family completely?
- Does bootstrap/install include the right runtime payload?
- Did we update the docs that explain the current rule model?

Use the [architecture standard](AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md) to identify the agreed design. Check what the current files and workflows actually do against that design. Report outstanding differences rather than assuming a documented target is already implemented.

This is a maintenance checklist for this repository only. It is not part of the runtime toolkit that gets installed into target repositories.

## Repo-Only Maintenance Skills

This list declares the required repo-only skills. Add each canonical path here and mark any skill responsible for upstream reconciliation with `(upstream reconciliation)`. Source validation compares these declarations with the skills on disk and the installer manifest.

- `.github/skills/aztf-maintainer-toolkit/SKILL.md` (upstream reconciliation)
- `.github/skills/aztf-maintainer-changelog/SKILL.md`

Use them when you want the agent to run repository-maintainer workflows for you.

Example invocations:

- `/aztf-maintainer-toolkit -show-upstream-changes`
- `/aztf-maintainer-toolkit check whether the AI toolkit is up to date`
- `/aztf-maintainer-toolkit run the alignment checklist for the current branch`
- `/aztf-maintainer-toolkit validate that the changed files complete the alignment checklist`
- `/aztf-maintainer-toolkit check whether this file should be runtime payload or repo-only`
- `/aztf-maintainer-changelog validate`
- `/aztf-maintainer-changelog update the changelog for the current branch`
- `/aztf-maintainer-changelog preview the pending release notes`
- `/aztf-maintainer-changelog consolidate the pending notes for this branch`

Notes:

- These skills are repo-only and should not be added to `installer/file-manifest.config`.
- If the request is "is the AI toolkit up to date?" and upstream contributor alignment is relevant, the skill should run `tools/check-upstream-contributor-drift.ps1` as part of the workflow and report the result.
- If the slash command does not appear immediately in VS Code, reload the window and try again.

## Upstream Contributor Sources

When local AI guidance is meant to align with the upstream HashiCorp contributor docs, use the repo-only source map at:

- `tools/config/upstream-contributor.json`

That file tracks upstream contributor guidance, the PR template used by PR-description maintenance, and the [changelog type configuration][changelog-types] used by review maintenance. The catalog supplies the default comparison revision and dates. A source-specific baseline overrides that default without advancing other sources. Keep the SHA-256 of each document paired with its revision. Each runtime workflow uses the files from the checkout being evaluated.

The drift checker derives local file and rule mappings from exact references in repo files and rule evidence blocks. Use the report, not the baseline file, to find affected consumers. Follow the repo-only [upstream reconciliation procedure](UPSTREAM_RECONCILIATION.md) to decide whether their behavior needs to change.

Non-catalog sources declare a canonical `referenceUrl`. Their local file and rule relationships are also derived from exact references, without hard-coded source-to-contract mappings.

Use `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing` as the canonical remote contributor-doc root when comparing local installer-repo references to upstream docs.

For a read-only [section-by-section comparison](UPSTREAM_RECONCILIATION.md), run `/aztf-maintainer-toolkit -show-upstream-changes` and then ask about a particular document or section. This is not an instruction to implement changes or refresh baselines.

The equivalent evidence command is `pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1 -ShowUpstreamChanges`. Add `-OutputFormat Json` for structured hunks, `-ProviderPath` for a local AzureRM clone other than `../terraform-provider-azurerm`, or `-Revision` with the reported full upstream SHA to repeat the comparison against the same upstream snapshot. It needs Git with `--no-lazy-fetch` support and sufficient local history for the reviewed content. The ordinary drift check does not require a clone.

## Current Contract Families

The current contract-driven domains are:

- `.github/contracts/provider-changelog.md`
- `.github/contracts/code-review.md`
- `.github/contracts/documentation.md`
- `.github/contracts/documentation-shared.md`
- `.github/contracts/function-documentation.md`
- `.github/contracts/docs-review-presentation.md`
- `.github/contracts/implementation.md`
- `.github/contracts/migration-presentation.md`
- `.github/contracts/pr-description.md`
- `.github/contracts/resource-migration.md`
- `.github/contracts/review-linter.md`
- `.github/contracts/review-architect.md`
- `.github/contracts/review-advocate.md`
- `.github/contracts/review-moderator.md`
- `.github/contracts/review-presentation.md`
- `.github/contracts/review-skeptic.md`
- `.github/contracts/testing.md`

## Current High-Signal Implementation Rule

Check the [ID examples][impl-ids] against `IMPL-SCHEMA-006`: normalizing Azure-returned IDs to canonical `.ID()` values should prevent phantom diffs without weakening configuration or import validation.

## Alignment Checklist

<a name="checklist-contracts"></a>

### 1. Contract structure is valid

For each affected decision, identify the condition, required action, narrow exceptions and owning rule. For a behavior comparison, confirm the [maintainer-designated toolkit baseline][toolkit-baseline] and compare its authoring and review outcomes with the current and proposed outcomes for the same inputs. Distinguish approved changes from regressions. When moving a rule, preserve its ID, anchor and evidence and update its consumers. Remove competing instructions rather than repeating the rule in a router or skill.

For the [v4 contract layout][contract-layout], check that each `<family>.md` destination is unique even on case-insensitive filesystems. At relocation, update the manifest, consumer reads, links, validators and regression mapping together. Verify installer upgrade cleanup and preserve the original EOF marker. Do not ship the directory placeholder.

For each changed or new contract, confirm it still has:

- A plain Markdown file under `.github/contracts/<family>.md` without `applyTo`
- `## Consumers`
- `## Canonical sources of truth (precedence)`
- `Conflict resolution:`
- `## Rule IDs`
- A [stable rule anchor][rule-links] for each rule heading. Check that links use local definitions pointing to the file containing the rule and its exact lowercase ID, including suffixes.
- `## Evidence hierarchy`
- Exactly one file-specific EOF marker comment on the last non-empty line, preserving existing marker IDs

### 1A. Guidance loading is complete and scoped

- Compare the [contextual selection target][guidance-selection] with each workflow's actual preflight. Confirm that every participating authoring and review route explicitly requires universal guidance once per run, including test-only work. An unrelated conversation must not load it. Check review-only obligations in both review modes, not in authoring.
- For each applicable index, verify that selection considers every entry, including required dependencies and absent artifacts. Test an uncertain condition that requires reading the rule to decide. Check that a newly discovered caller triggers any additional required reads before work continues, without repeating verified reads.
- For on-demand guidance, compare the same decision with clear evidence and with a mapping that needs clarification. Only the latter should load the relevant example. Both must gather the required evidence. Record outstanding differences from the target; do not drop existing workflow minimums to pass this check.
- Before extraction, [check each proposed grouping][rule-grouping] against the owning contract and its consumers. Identify a task that requires the whole family and check whether another task needs only one member. Verify that a navigation link does not broaden the required reads.
- For every index, check one descriptive entry per indexed rule pointing to its exact heading and anchor. Keep implementation and testing rules individually selectable. Verify the requirements, example and applicable evidence separately for every ID. Each file needs one owning contract, one active manifest entry, no `applyTo` and one final marker (filename without `.md` plus `-EOF`).
- Check both Git review modes, including a non-Go change, a shared helper and missing deliverables. Verify that role inputs select conditional checks before use and that an empty report still uses the inline review template without loading card formats. Check standalone documentation citations without starting Git review. For migration, distinguish classification from execution and preserve reporting on a stop after baseline.
- For testing, compare pinned migration with rolling comparison and polling with non-polling setup callbacks. Verify selection in authoring and both reviews, including helper-only edits and missing tests. Preserve execution safeguards.
- For implementation and testing, compare direct evidence with a case needing a worked example. Check the rule links to the specific topic, not a broad guide. Verify both Git reviews keep conditional reads for migration, SDK changes, generation, errors and concurrency without requiring every example. A missing or truncated selected guide must stop the workflow, including when selected later.
- In indexes, rules, companions and consuming skills, check that numbered IDs link to exact rule anchors and wildcard IDs link to every index section containing that family. Verify that prose links do not declare ownership. Test a same-index family link, a wrong but valid section and a missing link for a split family.
- Verify direct file header preflight for specialists, both Git reviews and otherwise unmatched edits. Check test-only work and a non-Go move into scope. Neither evidence-only reads nor an unrelated conversation should start a file check.
- Verify that missing content selects its required rule. Exercise missing, partial and wrong-marker applicable rules as preflight failures and confirm unrelated rules are not prerequisites. A link, index entry or marker search does not count as a full rule read.
- Check `applyTo` on every shipped router. Keep contracts and companions outside instruction discovery. [Match explicit reads to the declared consumers][workflow-scope].
- Trace automatic selection and mandatory reads together. Check that a broad selector or preflight does not pull every implementation path into a single task. Apply the [complete-read standard][guidance-loading] to each selected file and reuse verified reads within the same run. A marker alone does not prove a complete read.
- Match each skill name to its directory. Shipped `aztf-` commands require `disable-model-invocation: true`. Automatic specialists and workflow stages use unprefixed names and `user-invocable: false`. Repo-only `aztf-maintainer-` commands support both invocation modes.
- Check the [skill structure and instruction protection standard][skill-structure] with the contract validator. Verify by role that the named inputs cover the actual evidence and that embedded instructions cannot change the authorized procedure, handoff or output. Distinguish inspection from live testing.
- In the toolkit source root only, every declared maintainer skill must read [AGENTS.md](../../AGENTS.md) to EOF and verify `AGENTS-EOF`. Skills marked for upstream reconciliation must also read [the reconciliation guide](UPSTREAM_RECONCILIATION.md) to EOF and verify `UPSTREAM_RECONCILIATION-EOF` before assessing drift. Keep both documents and all maintainer skills out of every installer section, including retired files. Never impose these checks on a provider checkout.
- Give each skill, companion, and maintainer guardrail an explicit `Read this skill to EOF and verify` instruction (use `guide` or `file` as appropriate), followed by the marker ID in backticks and `as the final marker`. Put the actual HTML comment only at the end.
- For new files uppercase the guide filename without `.md`, the skill directory, or the contract family without `.md`. Append `-EOF`, `-SKILL-EOF`, or `-CONTRACT-EOF`, respectively. Preserve the documentation guide prefix and published abbreviations in [the validator](../../tools/validate-contracts.ps1).
- Keep JSON schemas valid JSON. Read required schemas end-to-end without inserting Markdown markers.

If the contract uses provenance, only use supported labels:

- `Published upstream standard`
- `Inferred maintainer convention`
- `Local safeguard`

When adding or revising a [local safeguard][upstream-authority]:

- Check for AzureRM implementations with the same constraints and verify what they actually do.
- Explain the technical reason for the choice and link the supporting evidence in the owning contract's rule.
- If you find no applicable precedent, say so in the evidence rather than implying provider practice.

Within a letter-suffixed sibling rule family such as `REVIEW-SCOPE-005A` and `REVIEW-SCOPE-005B`:

- Keep sibling rule headings ordered by full rule ID.
- Do not renumber existing rules solely to improve ordering.
- If ordering drift is found while touching that family, fix it before publishing the repo package.

### 2. Consumer files are aligned to the contract

For every declared consumer in a contract:

- The file exists
- The file references the contract using its repository-relative path or a Markdown link resolved from the referencing file. A section fragment does not change which contract is referenced.
- Declare `Requires EOF Load: yes` for each consuming skill. Only routing pointers that delegate preflight to a skill may declare `no`.
- Check that unit tests, acceptance tests, and provider entries select `unit-testing`, `acceptance-testing`, and `provider-changelog` respectively. Verify the selected skill and contract reads, including a missing or incorrect marker stop. Check mixed work and first-use footer order. Test-only edits do not start resource implementation and evidence-only reads do not start authoring.
- Bind each required read to its own marker on the same line, for example ``Read `.github/contracts/testing.md` to EOF and verify `TESTING-CONTRACT-EOF`.`` A relative Markdown link is also valid. Checklist wording may use `read ... to EOF and verified ...`.
- Keep conditional loads conditional. Verify routed skills at their load step and stop if required guidance is missing, truncated, or has a different marker.
- Check [navigation at each use][rule-links], not just definitions. Remove one repeated link, substitute another valid rule or skill, omit a family section and drop an example fragment. Verify each fails validation. Check that the linked example actually demonstrates the decision and that inventories, literal outputs and required reads are unchanged.
- For documentation, check the shared contract and all applicable resource and function contracts. Test standalone function examples, both upgrade guide locations, mixed examples in both directions, and reviews triggered by Go changes alone. Check that direct evidence suffices without a companion, a clarification loads only the needed example, and missing checkout evidence stays explicit. Exercise missing, truncated and wrong-marker selected files, including mid-task.

### 2A. Implementation and review select the same rules

For changes to routing or implementation guidance, use the applicable cases below. Compare authoring and both review modes with equivalent inputs, respecting each review's own change set. Verify which guidance was selected as well as the outcome.

| Case | What to verify |
| --- | --- |
| Header-only change or new test file | Check applicability against the selected revision even without header text. Distinguish a missing required header, an accepted older year and an excluded file. Do not start implementation for test-only work. |
| Refresh switched to an unchanged cache | Select freshness from the caller. Distinguish stale absence from reuse within one valid snapshot. Do not select unrelated pagination or worker guidance. |
| New ordinary resource or data source | Select packaged typed guidance even beside an untyped counterpart. Check SDK and layout independently. |
| Packaged maintenance | Follow registration to the factory or receiver. Preserve the existing SDK. Service-root registration alone is not a flat implementation. |
| Specialized Framework surface | Select the specific surface. A List does not change the managed parent's SDK. |
| Mixed changes or shared helpers | Include all affected callers and their applicable guidance once, including tests and documentation required without a corresponding file change. |
| Verified flat implementation | Stop ordinary authoring for that target. Both reviews block an introduced flat implementation regardless of PR age. Do not blame unchanged historical code. Continue supported work and disclose excluded coverage. |
| Missing registration or package evidence | Identify what remains unknown. Do not infer layout or migration eligibility from filenames. |

For review changes, verify that the coordinator can schedule checks before the reviewer performs them. Trace a finding through inspection, handoff and linkage before completion. Distinguish an outstanding check from a completed investigation with an unresolved fact. Preserve required preflight stops, exact diagnostics and the consolidated verification footer with its approved exceptions.

### 2B. Managed resource migration stays isolated

- Check that only an explicit `/aztf-migrate` request starts migration. An eligibility-only request stops after classification without edits. Ordinary authoring and review must not load the execution procedure. Verify that reviews recommend the command for flat managed resources, not data sources, without deciding eligibility.
- Exercise packaged untyped conversion in place and both eligible flat layout moves. Verify that layout moves preserve the SDK. Check an older PR with a later flat addition and a case with insufficient history: neither qualifies. Preserve the already-packaged typed hard stop.
- Trace the selected destination through the executor, applicable shared and destination rules, handoff schema and report. Verify behavior against the original implementation, including local work, registration and tests. Do not require typed-only checks for an untyped destination.

### 3. Companion guidance points back to the contract

Declare each guide under `.github/companions/<domain>/` in its owning contract. Both the contract and its full-load consumers must say `Read each selected companion to EOF and verify its final marker` (or `verified` in a checklist). Only select guides required for the task, including any workflow minimum. Each companion file should:

- Explicitly state that it is companion guidance
- Link to the owning contract in the introduction without repeating the path after the link. The validator uses the same reference check as consumer discovery and also accepts existing repository-relative paths.
- Defer compliance authority to the contract instead of acting as a second authority source
- For documentation, use plain Markdown under `.github/companions/documentation/` without `applyTo`. Link from the applicable rules to stable worked examples. Use `DOCUMENTATION-<UPPERCASE-BASENAME>-EOF` without `.md`, including in `shared/`. Verify the complete shipped inventory even though no example is automatically required.
- When retiring a path, remove ordinary authoring examples and check for stale references. Keep transitional flat-layout examples in the migration companion only.

<a name="checklist-companion-coverage"></a>

#### Companion coverage checks

Apply the [mandatory completion gate][mandatory-completion-gate] by behavior, not by counting rule IDs, links or code blocks:

- Follow the applicable authoring or review route to the shipped example. For each standard path and exception, check that the example starts from the same condition and produces the required outcome. Link to an existing example when it demonstrates that behavior.
- For implementation choices, show the code that makes the difference. Trace Terraform configuration through the schema, model, request and refreshed state only where relevant. For an evidence or eligibility decision, a worked scenario showing the evidence and resulting action can suffice.
- Where practical, run the actual example in isolation and check the relevant result, not just compilation. If execution is impractical, explain why and what you verified instead. Apply the [validation cases][checklist-validation] to the affected behavior.
- Report the example location, evidence and any uncovered paths. A passing validator, a stored expectation or a test of a different implementation cannot establish that the example works.

### 3A. Runtime guidance examples stay generic

For runtime guidance under `.github/copilot-instructions.md`, `.github/instructions/`, `.github/contracts/`, `.github/rules/`, `.github/companions/`, and `.github/skills/`:

- Prefer generic placeholders such as `{{RESOURCE_NAME}}`, `{{FIELD_NAME}}`, and `{{SERVICE_NAME}}` for broad rules and worked patterns
- Avoid concrete resource-specific examples when the rule is meant to generalize across the provider
- Keep concrete resource names only when they are part of intentional evidence, a regression fixture, or a dedicated examples document

### 4. Rule-reference and architecture documentation is still accurate

Update `docs/CODE_REVIEW_RULES.md` when either of these happens:

- A new contract family is added
- A new rule area is introduced that is useful for end users to understand

You do not need to update it for every new individual rule inside an already-documented area.

Update repo-only architecture and maintainer reference docs when the repository's customization layout or responsibilities materially change, for example:

- `docs/maintainers/ARCHITECTURE.md` when the repo structure, runtime payload, or repo-only maintenance tooling model changes
- `docs/maintainers/AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md` when the contract, routing, skill, or payload-boundary direction changes
- `docs/maintainers/AI_REGRESSION_HARNESS.md` when the harness entrypoints, scoring flow, or maintainer benchmark model changes materially

### 5. Runtime payload and maintenance tooling stay separated

Compare the contract families above and the architecture standard's runtime inventory with the active installer manifest sections. Check paths in both directions, not just counts. Retired entries are cleanup instructions, not shipped files.

When a new file is added, decide whether it is:

- Runtime toolkit payload
- Repo-maintenance-only tooling

Runtime toolkit payload belongs in `installer/file-manifest.config` if it must be copied into target repositories.

Typical runtime payload files:

- `.github/copilot-instructions.md`
- Manifest-listed routers and schemas under `.github/instructions/`
- Manifest-listed contracts under `.github/contracts/`
- Manifest-listed individual and grouped rule files under `.github/rules/<domain>/`
- Manifest-listed companion guides under `.github/companions/`
- Manifest-listed skills under `.github/skills/`
- `.vscode/settings.json`

Typical maintenance-only files that should stay out of the installed payload:

- `tools/config/upstream-contributor.json`
- [Preferred model configuration and synchronization][preferred-model]
- `tools/validate-ai-toolkit.ps1`
- `tools/LoggyPad.ps1`, `tools/Test-LoggyPad.ps1`, `tools/config/loggypad.json` and `.changelog/*.json`
- `tools/validate-contracts.ps1`
- `tools/check-upstream-contributor-drift.ps1`
- `.github/workflows/contracts-validation.yml`
- All repo-only maintenance skills declared above
- Repo-only maintenance checklists like this file

### 6. Changelog and release docs are aligned

- Follow the [toolkit changelog workflow][changelog-workflow] for pending changes. The [maintenance skill](../../.github/skills/aztf-maintainer-changelog/SKILL.md) owns editorial checks, wording and consolidation, not formatting.
- Use [LoggyPad](../../tools/LoggyPad.ps1) and its [catalog](../../tools/config/loggypad.json) for validation, preview and generation. Keep the [CI check](../../.github/workflows/loggypad.yml) read-only and independent of provider HCL guidance.
- Keep dated release sections and archive contents intact. Update the [release procedure](../../.github/workflows/RELEASING.md) when release or maintenance expectations change.

<a name="checklist-validation"></a>

### 7. Validation passes

For a batch of related changes, use focused checks between edits and run the full validation flow when the batch is ready. Report which checks ran and which remain outstanding.

- For an affected implementation decision, compare a compliant case, a violation and a plausible false positive. If a path was intentionally retired, verify the expected stop or diagnostic rather than preserving an obsolete success expectation.
- For routing changes, compare single and mixed tasks before and after the change. Record the selected files and, where available, initial and total model input. Do not equate source size or matching globs with observed input. Confirm that required evidence and coverage were preserved.
- Label mechanical checks, stored regression expectations, isolated experiments and live workflow results separately. A passing stored case does not show that a live workflow made the same decision.

Preferred one-shot maintainer validation:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1
```

That command runs the current repo-level maintainer validation flow in one pass:

- Preferred model slug and rendered label consistency, without changing the regression baseline
- Explicit changelog-decision validation for current branch changes
- LoggyPad catalog, entry and release history validation plus isolated release preparation tests
- Contract validation
- Deterministic argument, help, output, and error regression tests for `Get-PRReady.ps1`
- Branch-local regression case runnability validation for changed cases and fixtures
- Integrity-lock validation and npm vulnerability auditing at every severity
- Markdown lint for `.github/`, `docs/`, `CHANGELOG.md` and major archives
- System Architecture diagram width, right-edge, and border-padding validation
- Release dry-run output boundary validation for the source repository and persistent user-profile installer
- Absolute HTTPS link validation for Markdown copied from the pull request template
- Regression harness validation and suite scoring
- Upstream contributor drift detection

In the default text mode, the validator starts with a blank line and a divider-framed `AI TOOLKIT VALIDATION` heading so its output is visually separate from the invoking shell prompt. It then reports each step in aligned status, name, and detail columns using `[RUNNING]`, `[PASSED]`, `[FAILED]`, or `[SKIPPED]` so long-running checks remain visible. While the regression harness or upstream drift checker runs, the validator also relays its aligned tagged substep statuses and continues buffering the complete child output for summary parsing and failure details. After execution, divider-framed uppercase headings separate the overall summary, a compact step/status/duration table, highlights, and failures; routine step descriptions stay out of the passing table and remain available in JSON or alongside failures. All human-readable execution status values are uppercase, while internal objects and JSON retain their existing lowercase status values. The report ends with a blank line so the next shell prompt is visually separate. JSON mode suppresses all progress and presentation output and returns only the machine-readable summary beginning directly with `{`.

If the current branch changes a regression case, fixture, or adjudicated example path under `tools/regression/`, the one-shot validator now expects the matching case to be `adjudicated` and to have a runnable `.result.json` example artifact. Schema-valid but non-runnable `ready` cases are not enough for the branch to validate cleanly.

The dedicated regression workflow also passes `-EnforceRegressionExpectations` to check the full adjudicated suite, independent of the changed-file scope. To reproduce just that scoring check locally, run `pwsh -NoProfile -File ./tools/regression/regression.ps1 -Run -EnforceExpectations`. See the [harness guide](../../tools/regression/README.md) for failure criteria and reports.

By default this runnability gate uses the current worktree when uncommitted edits exist, and falls back to branch-diff scope when the worktree is clean. Override that behavior with `-ChangedRegressionScope Worktree`, `-ChangedRegressionScope Branch`, or `-ChangedRegressionScope Combined` when you need a stricter or broader audit.

If the current branch intentionally does not need a changelog entry, make that explicit instead of relying on path-based inference:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1 -ChangelogNotRequired -ChangelogReason "Repo-only maintenance change with no release-note impact"
```

When you need the machine-readable summary:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1 -OutputFormat Json
```

If you intentionally want the summary without failing on unresolved upstream drift:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1 -AllowDrift
```

If you want CI-style behavior that still fails on changed tracked sources or rule issues but tolerates the currently known uncovered topic catalog gaps:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1 -AllowCatalogIssues
```

The lower-level commands remain available for debugging and targeted re-runs.

Run the repository-wide npm security audit directly with:

```powershell
pwsh -NoProfile -File ./tools/Test-NpmSecurity.ps1
```

Normal validation is read-only and fails when any tracked npm lockfile reports a low, moderate, high, or critical vulnerability. To stage npm's safe fixes and same-major transitive dependency overrides, then apply them only after a clean re-audit, run:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1 -FixNpmAudit
```

Remediation refuses to modify dirty manifests. A semver-major fix remains blocked unless the maintainer explicitly adds `-AllowBreakingNpmFix`; the full validation flow then verifies the resulting dependency graph and repository behavior.

#### Reviewed dependency overrides

The repository-only tooling manifest at `tools/npm-validation/package.json` retains `markdown-link-check` 3.15.0 and uses `markdownlint-cli2` 0.23.3. Its exact transitive overrides address vulnerable dependencies without accepting npm's suggested parent-package downgrades:

| Package | Override | Reason |
| --- | --- | --- |
| `smol-toml` | `1.9.1` | Replaces the vulnerable `1.8.0` pin retained by Markdownlint CLI. |
| `katex` | `0.18.2` | First patched release for the reported trust-restriction bypass; exceeds micromark's declared `0.16.x` range. |
| `markdown-it` | `15.0.3` | Fixes the parser denial-of-service advisories still affecting Markdownlint CLI's exact `15.0.1` dependency. |
| `basic-ftp` | `6.2.6` | Fixes directory-listing parser denial of service, including the MLSD parsing issue affecting `6.2.3`; exceeds `get-uri`'s declared `5.x` range. |
| `css-what` | `8.1.0` | Fixes CSS selector parsing and serialization advisories; exceeds the `^6.1.0` ranges declared by `cheerio-select` and `css-select`. |
| `ip-address` | `10.7.4` | Fixes address-parsing and cross-family subnet-check advisories in the proxy dependency graph. |
| `undici` | `7.30.1` | Fixes the reported EventSource, integrity-check, and content-decoding advisories. |

The KaTeX, Basic-FTP, and `css-what` overrides are compatibility exceptions, not routine in-range updates. Isolated checks exercised Markdown math rendering, link-checker success/redirect/missing-link results, FTP downloads and cache/error behavior, MLSD timestamp fallback, Unix listing parsing, and FTP-hosted PAC proxy routing. For selector upgrades, exercise both Markdown and embedded HTML links through the link checker on CI's Node version. A clean audit does not establish general compatibility; rerun the affected checks when these overrides or their consumers change. Prefer a supported upstream dependency range when one becomes available.

The shared graph still emits the `whatwg-encoding@3.1.1` deprecation warning through Cheerio's `encoding-sniffer` dependency. This is not a current audit finding. Keep the warning visible and defer migration to `@exodus/bytes` until upstream supports it or a separately reviewed compatibility change is needed; a zero-vulnerability audit does not mean an install is warning-free.

Run:

```powershell
pwsh -NoProfile -File ./tools/LoggyPad.ps1 -Validate -CheckBranch
pwsh -NoProfile -File ./tools/Test-LoggyPad.ps1
```

```powershell
pwsh -NoProfile -File ./tools/validate-contracts.ps1
```

When local AI guidance is meant to stay aligned with upstream HashiCorp contributor docs, also run:

```powershell
pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1
```

Use JSON output if you want the machine-readable report:

```powershell
pwsh -NoProfile -File ./tools/validate-contracts.ps1 -OutputFormat Json
```

```powershell
pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1 -OutputFormat Json
```

The JSON report now groups dynamically discovered rule coverage by local file as well as by upstream source, so you can review provenance and evidence gaps contract-by-contract instead of only source-by-source.

The detector compares hashes, catalog membership and exact references. It does not infer mappings or decide what a change means. When `semanticReviewRequired` is true, use [upstream reconciliation](UPSTREAM_RECONCILIATION.md) before editing guidance or refreshing baselines. Include uncovered, untracked and stale topics, missing references and rule evidence gaps. Report failed retrievals separately.

When the upstream pull request template changes, review the mapped `PRDESC-*` rules plus the PR-description skill, lean schema, and regression fixtures before refreshing its baseline. The runtime drafting workflow must continue reading the current checkout template rather than fetching the remote template.

When rule-level mappings exist, use the drift report to review the current provenance label and evidence bullets for each mapped rule ID before changing the rule text.

If the current file contents and workspace validators are clean but the VS Code Problems tab still shows old YAML errors, treat them as potentially stale editor diagnostics before assuming the workflow is still broken.

Practical recovery step:

- Reload the VS Code window so the YAML language service rebuilds diagnostics from the current on-disk files

### 8. Bootstrap payload matches expectations

Release validation does not use bootstrap. Treat this repository as source-only and stage a reserved-version `0.0.1` dry-run bundle under an external temporary root. The dry run has exactly two outcomes: PowerShell and Bash checksum agreement, and staged-installer `-Version` output equal to `0.0.1`. Attempted Bash mismatches and execution failures must fail rather than warn. Do not pass a repository target or install AI files during this check. The one-shot validator checks that the bundle builder rejects output roots inside this repository and under the persistent user-profile installer.

When the runtime payload changes, confirm bootstrap/install copies the expected runtime files from the manifest and does not accidentally include maintenance tooling.

At a minimum, verify that:

- New runtime contracts are copied
- Contracts and companions are copied with their directory structure, links resolve in the target, and upgrades remove only retired paths after successful installation
- New or updated routing instructions are copied
- Updated skills are copied
- Maintenance-only scripts are not copied into target repositories
- In an isolated installer test, verify that installation, upgrade and removal leave a target-owned `AGENTS.md` byte-for-byte unchanged and do not create one when absent. Keep this test separate from release dry runs.

### 9. Avoid known formatting and validation traps

When maintaining AI-toolkit support docs and checklists in this repository:

- Prefer flat bullet lists over numbered lists when the exact sequence is not important
- Avoid adding ordered lists just for presentation symmetry
- If a document is intended to be machine-read, copied into chat, or reused in validation-sensitive contexts, favor simpler Markdown structures

Standard authoring pattern for AI-toolkit files:

- Follow the [plain-text guidance standard][toolkit-direction]. Check links to renamed headings and preserve exact review and migration output and pirate messages.
- Follow the [Markdown link style][markdown-links], including evidence bullets. In all maintained Markdown, separate internal and cross-document anchors and check that each populated reference group has its source comment and empty groups have none. Keep [section anchors][section-links] stable when editing headings. Run [contract validation](../../tools/validate-contracts.ps1) to check targets, reference labels, alphabetical order within each group, separation, and placement. Compare rendered destinations and verify that the [drift report](../../tools/check-upstream-contributor-drift.ps1) still maps each source to the same rules. Keep copied examples self-contained.
- Use titled subsections to express the major stages or categories
- Use flat or nested bullets under each title to express the concrete guidance
- Let heading order and bullet indentation convey sequence instead of explicit numbering
- Treat this as the default pattern for `.github/skills/` and `.github/instructions/`

This is a practical safeguard. The CI/CD pipeline validates Markdown with the immutable commit selected for `DavidAnson/markdownlint-cli2-action` v18, and we have previously hit `MD029` failures in AI-toolkit files.

Known failure pattern:

- Multiple top-level ordered lists under the same section that each restart at `1.`
- Mixed ordered-list numbering styles that make markdownlint treat the numbering as inconsistent

Practical rule:

- If the content is just a set of guidance bullets, use unordered lists
- If you truly need an ordered list, keep one consistent ordered-list sequence instead of creating multiple sibling ordered lists that each restart at `1.`
- Prefer titled subsections plus bullets for procedural guidance, letting heading order and bullet indentation convey sequence without explicit numbering

If a skill or instruction file uses ordered lists only for presentation, flatten them to bullets.

Local pre-check equivalent:

```powershell
pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1
```

## Quick “Is Everything Up To Date?” Answer Flow

When asked whether the AI toolkit is up to date, check these in order:

- `pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1` passes.
- `installer/file-manifest.config` includes all required runtime payload files.
- `docs/CODE_REVIEW_RULES.md` still matches the current contract families and rule areas.
- Repo-only architecture and benchmark docs still describe the current layout and maintainer workflow shape.
- LoggyPad reflects the pending changes and `CHANGELOG.md` reflects the current published major.
- No new contract, skill, router, or companion file was added without corresponding alignment updates.

Report mechanical validation, upstream alignment and observed workflow behavior separately. Identify any unresolved drift, missing evidence or differences from the agreed design. Do not claim full alignment from a passing validator alone.

<!-- Internal Section Anchors -->

[checklist-validation]: #checklist-validation

<!-- Cross-Document Section Anchors -->

[changelog-workflow]: ../../CONTRIBUTING.md#changelog-workflow
[contract-layout]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#contract-layout
[guidance-loading]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#guidance-loading
[guidance-selection]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#guidance-selection
[impl-ids]: ../../.github/companions/implementation/implementation-ids.md#impl-ids
[mandatory-completion-gate]: ../../AGENTS.md#mandatory-completion-gate
[markdown-links]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#markdown-links
[preferred-model]: ../../CONTRIBUTING.md#preferred-model
[rule-grouping]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#rule-grouping
[rule-links]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#rule-links
[section-links]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#section-links
[skill-structure]: ../../AGENTS.md#skill-structure
[toolkit-baseline]: ../../AGENTS.md#toolkit-baseline
[toolkit-direction]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#toolkit-direction
[upstream-authority]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#upstream-authority
[workflow-scope]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#workflow-scope

<!-- External Sources and Examples -->

[changelog-types]: https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.changeloggy.hcl
