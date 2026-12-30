---
name: pr-description
description: "Turn AzureRM branch evidence into a suggested title and an annotated copy of the checkout's PR template."
user-invocable: false
---

# PR Description Drafting Method

## Scope

Use this skill only when routed by [`.github/skills/aztf-draft-pr-description/SKILL.md`](../aztf-draft-pr-description/SKILL.md) inside `terraform-provider-azurerm` or a fork with the same repository name and expected structure.

This skill turns one compact local evidence set into one draft. It does not perform repository discovery, GitHub searches, network refreshes, policy reloads, tests, or final presentation.

## Required sources

- Read this skill to EOF and verify `PRDESC-SKILL-EOF` as the final marker. Return an incomplete preflight to the entry point on any partial read or incorrect final HTML comment.
- Read `.github/contracts/pr-description.md` to EOF and verify `PRDESC-CONTRACT-EOF`. Reuse the entry point's verified reads from this invocation.
- Read `.github/instructions/pr-description-draft.schema.json` to EOF.
- Use only evidence collected by this invocation of [`/aztf-draft-pr-description`](../aztf-draft-pr-description/SKILL.md).
- Apply relevant `PRDESC-*` rules from the contract.

## Input handoff

Consume:

- Canonical worktree, direct Git branch, full `HEAD`, selected local base, and merge base.
- When stale-base recovery ran, the accepted local candidate origin and recovered net scope instead of the inflated named-main scope.
- Complete changed-path inventory and non-ignored untracked paths.
- Current branch commit subjects.
- The current worktree's pull request template.
- Compact implementation evidence for every independently user-facing changed surface, including title-subordinate existing surfaces.
- Matching registration, test, documentation, Resource Identity, List Resource, and security evidence when applicable.
- Explicit developer-provided facts and validation results.

Do not run tools, rediscover the repository, or request audit-only evidence.
Do not request exact-path searches or test-function inventories when the entry-point skill already supplied matching changed paths.

## Drafting procedure

### Classify the change-set

- Normalize changed paths to added, modified, renamed, copied, deleted, or untracked.
- Trust the entry-point skill's accepted recovered scope, including a scope recovered from a mainline integration merge's second parent; do not reintroduce paths excluded as incorporated history.
- Identify each user-facing Terraform surface and service package.
- Consume the entry-point skill's lightweight relationship graph and select one coherent primary surface or connected surface set.
- Treat directly evidenced cross-service consumers, shared provider or framework helpers, common abstractions, and dependent resources as one change intent regardless of package boundaries.
- Return control to the entry-point skill for a hard stop only when two or more independent user-facing intents remain and no one title plus coherent description can represent them honestly. Never infer unrelated intent from package, path, file, or surface counts alone.
- Keep registration, tests, documentation, Resource Identity, List Resource, generated, and vendored changes subordinate when they support the primary change.
- Keep title-subordinate existing Resource, Data Source, Action, and provider changes eligible for body, PR type, and changelog treatment when their implementation evidence proves distinct user-facing behavior.
- Build one concise material behavior inventory for every independently user-facing surface. Capture management or query scope, meaningful lifecycle semantics, plan/read/import type or ownership guards, computed outputs whose purpose matters, list filters or enumeration scope, state normalization or drift-prevention behavior, and removal or disable transitions that actively clear API-retained values.
- Represent every material behavior with one or more atomic records containing its owning Terraform surface, exact lifecycle path or paths, behavior kind, and observable outcome. Keep retry, wait, validation, guard, clear, normalization, and other behavior kinds separate unless evidence proves each one for the same owner and path.
- Do not transfer behavior across related surfaces, shared helpers, or lifecycle paths. Combine surfaces or paths in one sentence only for the intersection of atomic records proven for every named surface and path.
- Consume compact evidence from changed custom request marshallers, payload builders, workaround clients, or equivalent update helpers when they decide whether configured values are omitted or actively cleared. Record only the observable clear behavior in the inventory.
- Preserve every independently configured retained-value family proven by the clear path; do not collapse several families into only the one observed by polling.
- Require changed enabling implementation evidence before classifying compatibility between a new surface and an existing consumer as changed behavior. Do not infer an enhancement from a new object flowing through an unchanged schema, ID, or association path.
- Classify proven corrections to premature lifecycle success, failed cleanup, valid operations that previously failed or hung, drift, or API-retained residual state as bug fixes on the owning existing surface. Keep polling, serialization, and client refactors subordinate when they do not prove a corrected user-facing failure mode.
- Exclude ordinary client construction, registration, helper names, SDK shims, generated code, and vendoring mechanics from that inventory unless they are independently user-facing. Do not exclude observable clear behavior merely because a custom marshaller, payload helper, or SDK workaround implements it.

### Select the title

- Apply [PRDESC-TITLE-*][prdesc-title-rules] once in fixed precedence.
- Produce exactly one evidence-backed title.
- Do not propose alternatives.

### Annotate the loaded template

- Start with the supplied worktree template and apply only the two edits allowed by [PRDESC-BODY-001]. Keep track of the inserted lines and changed markers for the entry point's in-memory comparison; do not strip existing comments or checkmarks.
- Put evidence near the field it helps answer, leaving all visible text, including the author's Description and disclosure, untouched.
- Before finalizing description or changelog wording, expand grouped subjects, lifecycle-path lists, and conjunctions into individual claims. Retain each claim only when one atomic record matches its owner, exact path, behavior kind, and observable outcome.
- Represent every item in the material behavior inventory once. Combine related behavior into compact prose and do not replace it with supporting plumbing detail.
- Use [PRDESC-CHANGELOG-001] to annotate a file-based Change Log from the supplied Git inventories, without writing the file or generating entry text. Use [PRDESC-CHANGELOG-003] only when the checkout explicitly requests legacy body entries.
- Do not grade correctness, surface defects, prescribe fixes, speculate about missing tests, or narrate every schema field and CRUD operation.
- Apply [PRDESC-EVID-*][prdesc-evid-rules] and [PRDESC-ISSUE-001] to section-specific comments. Identify known assistance under [PRDESC-BODY-004].

### Decide checklist states

- Apply [PRDESC-CHECK-*][prdesc-check-rules] to the actual template wording. Leave personal attestations unchecked; distinguish authored tests and docs from verified execution in the supporting facts.

## Output handoff

Emit one object conforming to `.github/instructions/pr-description-draft.schema.json`:

- Use `schemaVersion=3.0`.
- Include `repository`, `title`, and `annotatedTemplate`. Use repo-relative paths in helper comments.
- Leave final presentation to the entry point.

Return the payload to the entry-point skill for one stability check, in-memory schema conformance check, and presentation. Do not ask the entry-point skill to reconstruct or serialize the payload through a terminal command.

<!-- Contract Rule References -->

[PRDESC-BODY-001]: ../../contracts/pr-description.md#prdesc-body-001
[PRDESC-BODY-004]: ../../contracts/pr-description.md#prdesc-body-004
[PRDESC-CHANGELOG-001]: ../../contracts/pr-description.md#prdesc-changelog-001
[PRDESC-CHANGELOG-003]: ../../contracts/pr-description.md#prdesc-changelog-003
[PRDESC-ISSUE-001]: ../../contracts/pr-description.md#prdesc-issue-001

<!-- Cross-Document Section Anchors -->

[prdesc-check-rules]: ../../contracts/pr-description.md#prdesc-check-rules
[prdesc-evid-rules]: ../../contracts/pr-description.md#prdesc-evid-rules
[prdesc-title-rules]: ../../contracts/pr-description.md#prdesc-title-rules

<!-- PRDESC-SKILL-EOF -->
