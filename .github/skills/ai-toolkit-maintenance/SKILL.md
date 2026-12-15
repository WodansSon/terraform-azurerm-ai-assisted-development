---
name: ai-toolkit-maintenance
description: Maintain this repository's AI toolkit scaffolding and alignment. Use when checking contract/consumer alignment, deciding whether files belong in the shipped bundle, updating the installer manifest, or validating repo-only AI guidance changes.
---

# AI Toolkit Maintenance

## Scope

This skill is for maintainers of this repository only.

Use it when working on the AI toolkit infrastructure in this repo, especially when:

- checking whether the toolkit is up to date
- checking upstream contributor drift and interpreting whether local AI guidance still aligns
- keeping contracts, companion guidance, and skills aligned
- deciding whether a file is runtime payload or repo-maintenance-only
- updating `installer/file-manifest.config`
- updating `docs/CODE_REVIEW_RULES.md`
- maintaining pending LoggyPad entries for toolkit changes
- validating contract-model and markdown alignment after AI-toolkit edits

This skill is intentionally repo-only. It is not part of the shipped runtime toolkit and should not be added to `installer/file-manifest.config`.

## Canonical sources of truth

When doing AI-toolkit maintenance in this repository, use these sources in this order:

- `docs/AI_TOOLKIT_ALIGNMENT_CHECKLIST.md`
- `tools/config/upstream-contributor.json`
- `CONTRIBUTING.md`
- `.github/pull_request_template.md`
- `installer/file-manifest.config`
- `.changelog/*.json`, `tools/config/loggypad.json` and the published `CHANGELOG.md`
- `tools/check-upstream-contributor-drift.ps1`
- `tools/validate-contracts.ps1`
- `.github/.markdownlint.json`
- the current contracts, companion guidance, and skills under `.github/`

## Mandatory: read the entire skill

Read this skill to EOF and verify `AI-TOOLKIT-MAINTENANCE-SKILL-EOF` as the final marker. A partial read or incorrect final HTML comment fails preflight.

## Preflight checklist

Before making AI-toolkit maintenance changes with this skill, complete this checklist:

- [ ] In the toolkit source root (alongside `installer/file-manifest.config`), I have read `AGENTS.md` to EOF and verified `AGENTS-EOF`. Never substitute a target repository's instructions.
- [ ] I have read `docs/AI_TOOLKIT_ALIGNMENT_CHECKLIST.md` to EOF.
- [ ] I have identified whether upstream HashiCorp contributor docs under `contributing/topics/` are part of the change I am making.
- [ ] If upstream contributor alignment is in scope, I will run `pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1` before concluding the toolkit is current.
- [ ] I have identified whether the target change is runtime payload or repo-maintenance-only.
- [ ] I have identified whether the change also requires updates to `installer/file-manifest.config`, `docs/CODE_REVIEW_RULES.md`, or a pending LoggyPad entry.

If preflight is incomplete, do not proceed with toolkit-maintenance work.

## Default authoring pattern

- Use titled subsections plus bullets for AI-toolkit prose.
- Let heading order and bullet indentation convey sequence.
- Avoid fragile ordered-list structures in `.github/skills/`, `.github/prompts/`, and `.github/instructions/`.
- In runtime guidance under `.github/copilot-instructions.md`, `.github/instructions/`, and `.github/skills/`, prefer generic placeholders such as `{{RESOURCE_NAME}}`, `{{FIELD_NAME}}`, and `{{SERVICE_NAME}}` for broad rules and worked patterns. Reserve concrete resource-specific examples for dedicated example docs, regression fixtures, or evidence that truly depends on the real upstream incident.

## Maintenance workflow

### MAINT-UPSTREAM-001: Review upstream PR workflow guidance before changing local maintainer workflow

- Rule: When local AI guidance changes contributor or maintainer PR workflow expectations, review upstream `guide-opening-a-pr.md` first and keep local workflow guidance aligned unless there is a deliberate repo-only reason to be stricter.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/guide-opening-a-pr.md` under `Process` and `What makes a good PR?`
  - That guidance defines the baseline PR process, checklist, testing expectations, and title/body expectations that local maintainer workflow should not drift away from casually

### MAINT-UPSTREAM-002: Distinguish provider PR entries from the toolkit release log

- Rule: Keep AzureRM entry requirements in `.github/instructions/provider-changelog-compliance-contract.instructions.md` and worked examples in its companion guide. `REVIEW-SCOPE-007` owns review findings; `PRDESC-CHANGELOG-001` owns drafting annotations. Neither governs this toolkit's own `CHANGELOG.md`.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [toolkit architecture standard](../../../docs/AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#upstream-requirements-and-toolkit-examples) establishes this ownership split. The provider guides below establish the source-branch entry requirement, not the toolkit's file layout.
  - `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-opening-a-pr.md`
  - `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/maintainer-merging.md`

### MAINT-UPSTREAM-003: Treat the drift checker as deterministic detection, then use AI for semantic review

- Rule: `tools/check-upstream-contributor-drift.ps1` uses pure logic only: tracked-source hash comparison, current upstream topic discovery from the upstream contributor index, exact local topic-reference discovery, and exact rule-evidence reference validation.
- Rule: It must not use heuristics to guess which local files or rules an upstream topic probably maps to.
- Rule: Exact-reference aggregation is only for proving local links that are already explicitly written in repo content. It is not the semantic mapping step.
- Rule: When the request is to check whether the AI toolkit is up to date, or when upstream HashiCorp contributor alignment is in scope, running `tools/check-upstream-contributor-drift.ps1` is a core step of this skill rather than an optional extra.
- Rule: When the drift checker reports changed upstream sources or rule issues, follow it with an AI-assisted maintainer review before changing local rules, provenance labels, or evidence blocks.
- Rule: When the drift checker reports uncovered upstream topics or dynamically mapped untracked topics, use AI-assisted review to decide whether a new tracked source or local guidance update is needed.
- Rule: Do not rewrite local guidance solely because a source hash changed; first determine whether the upstream change actually changes the meaning of the guidance.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Added because pure logic can prove exact references and exact drift states, but cannot prove semantic equivalence or meaning-preserving upstream rewrites
  - The repo-only maintainer workflow needs an explicit handoff from deterministic detection to AI-assisted semantic review rather than heuristic auto-mapping

### MAINT-UPSTREAM-004: Keep contributor merge-conflict guidance aligned with upstream FAQ expectations

- Rule: Do not broadly tell contributors to rebase or merge from `main` just because a pull request is stale or conflicted; prefer that only after a maintainer has reviewed the PR and explicitly requested it.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in `hashicorp/terraform-provider-azurerm/contributing/topics/frequently-asked-questions.md` says contributors should generally rebase or merge from `main` only once a maintainer has taken a look through the PR and explicitly requested it
  - That guidance is relevant when local maintainer workflow or AI suggestions discuss how contributors should resolve merge conflicts on open PRs

### MAINT-UPSTREAM-005: Review upstream pull request template drift against the drafting workflow

- Rule: Track HashiCorp's `.github/pull_request_template.md` as a non-catalog upstream maintenance source with an explicit canonical reference URL.
- Rule: When its hash changes, review heading order, checklist wording, required disclosure sections, and section semantics against the mapped `PRDESC-*` rules before updating the tracked baseline.
- Rule: Update the PR description contract first when drafting policy changes. Update the skill when procedure changes, the schema when handoff shape changes, and regression fixtures when expected output changes.
- Rule: Do not make `/draft-pr-description` fetch the remote template; runtime continues to read the current checkout's template only.
- **Provenance**: Local safeguard.
- **Evidence**:
  - `https://github.com/hashicorp/terraform-provider-azurerm/blob/main/.github/pull_request_template.md`
  - Template structure can change independently from contributor-topic documentation and can invalidate local checklist or body-population assumptions

- Classify the change first:
  - Decide whether the file belongs in shipped runtime payload or repo-only maintenance tooling.
  - Leave repo-only files out of `installer/file-manifest.config`.

- Keep authority boundaries clear:
  - When translating provider guidance into toolkit rules, follow [Upstream requirements and toolkit examples](../../../docs/AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#upstream-requirements-and-toolkit-examples).
  - Companion guidance should point back to the relevant contract.
  - Skills and routing files should not become competing authority sources.

- Update adjacent surfaces together when needed:
  - Runtime payload changes may require manifest updates.
  - New contract families or rule areas may require `docs/CODE_REVIEW_RULES.md` updates.
  - Record user-visible toolkit changes using the [LoggyPad workflow](../../../CONTRIBUTING.md#toolkit-changelog), not the provider changelog guidance.

- Keep upstream contributor guidance aligned without hardcoding it blindly:
  - Use `tools/config/upstream-contributor.json` for tracked-source baselines only.
  - Treat `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing` as the canonical remote contributor-doc root when comparing local references to upstream docs from this installer repo.
  - Run `pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1` to detect when tracked upstream docs have changed since the local baseline.
  - Let the drift checker derive local mappings dynamically from exact upstream topic references already present in repo files and rule evidence blocks.
  - Let non-catalog sources such as the upstream pull request template declare a canonical `referenceUrl`; derive their local file and rule mappings from exact references rather than hard-coded ownership.
  - Use AI semantic matching after that deterministic pass to assess uncovered, changed, renamed, or merged upstream topics that do not already have explicit local links.
  - Do not add heuristic mapping rules to the script. If exact references are missing, let the drift checker surface that as a maintainer review event.
  - Treat the drift checker as the deterministic detection stage only; if it reports changed sources or rule issues, perform an AI-assisted semantic review before editing local guidance.
  - When a tracked upstream doc changes, review the dynamically discovered local references and remove any conflicting local rules while preserving verified tribal knowledge that still does not conflict.

- Run the repo maintenance checks:
  - Prefer `pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1` for the one-shot maintainer validation flow.
  - Use `pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1 -AllowCatalogIssues` when CI should still fail on changed tracked sources or rule issues but the remaining uncovered upstream topic catalog gaps are being reviewed separately.
  - Treat the one-shot validator as including an explicit branch-local changelog decision: add or update the branch's pending entry, or rerun with `-ChangelogNotRequired -ChangelogReason "..."` when no release-note entry is warranted.
  - Run `pwsh -NoProfile -File ./tools/check-upstream-contributor-drift.ps1` when local AI guidance is meant to stay aligned with upstream HashiCorp contributor docs.
  - Run `pwsh -NoProfile -File ./tools/validate-contracts.ps1` after contract or consumer changes.
  - Run `pwsh -NoProfile -File ./tools/validate-ai-toolkit.ps1` after Markdown-based AI-toolkit changes so npm dependencies are audited and installed from the repository lockfile before Markdown validation.

## Output expectation

When asked to maintain the AI toolkit in this repository, provide:

- The files that need to stay aligned
- Whether `tools/check-upstream-contributor-drift.ps1` was run, and if not, why it was out of scope
- Which upstream contributor docs were reviewed or reported as drifted
- Whether the upstream topic catalog changed, including uncovered upstream topics, dynamically mapped untracked topics, stale tracked topics, or stale local topic references
- Which dynamically discovered local rule IDs need provenance or evidence review
- Which uncovered or changed upstream topics require AI semantic mapping review because no explicit local link already exists
- Which changes are runtime payload versus repo-only
- What validations were run
- Any remaining alignment gaps

## Verification (assistant response only)

When (and only when) this skill is invoked, the assistant MUST append the following line to the end of the assistant's final response:

Skill used: ai-toolkit-maintenance

Rules:
- Do NOT write this marker into any repository file.
- Do NOT emit the marker in intermediate/progress updates; only in the final response.

<!-- AI-TOOLKIT-MAINTENANCE-SKILL-EOF -->
